import { randomUUID } from 'node:crypto'
import * as s from '../../src/shared/api/schema.ts'
import { shift, today } from '../../src/shared/lib/dates.ts'
import {
  adminIssueViews,
  budgetView,
  dashboardView,
  mealView,
  monthlyView,
  pollView,
} from '../../src/shared/api/views.ts'
import {
  dateFilter,
  dateRange,
  favouriteEntries,
  mealData,
  pollData,
  rows,
  validDay,
} from './data.mjs'
import { found, jsonBody, Problem, route, valid } from './http.mjs'
import { listMeals } from './student.mjs'
import { ensureWeeklyMeals, latestWeeklyMenu, saveWeeklyMenu } from './weekly.mjs'

const admin = (method, path, fn) => route(method, '/admin' + path, 'admin', fn)
const payload = async (context, schema) => valid(schema, await jsonBody(context.request))
const iso = (value) => new Date(value).toISOString()

async function saveMeal(c) {
  const body = await payload(c, s.mealInput)
  validDay(body.date)
  if (new Set(body.itemIds).size !== body.itemIds.length) {
    throw new Problem(400, 'Choose each menu item only once.')
  }
  const items = await c.db.items.countDocuments({ id: { $in: body.itemIds } })
  if (items !== body.itemIds.length) throw new Problem(400, 'Choose existing menu items.')
  let meal
  try {
    if (c.id) {
      const update = { $set: body }
      if (body.specialDayLabel === undefined) update.$unset = { specialDayLabel: '' }
      meal = found(
        await c.db.meals.findOneAndUpdate({ id: c.id }, update, {
          projection: { _id: 0 },
          returnDocument: 'after',
        }),
      )
    } else {
      meal = { ...body, id: randomUUID() }
      await c.db.meals.insertOne({ ...meal })
    }
  } catch (error) {
    if (error.code === 11000) throw new Problem(409, 'That date and meal slot already has a menu.')
    throw error
  }
  return mealView(await mealData(c.db, [meal]), meal, c.user, c.config.deviationThreshold)
}

async function saveItem(c) {
  const body = await payload(c, s.itemInput)
  if (c.id) {
    return found(
      await c.db.items.findOneAndUpdate(
        { id: c.id },
        { $set: body },
        { projection: { _id: 0 }, returnDocument: 'after' },
      ),
    )
  }
  const item = { ...body, id: randomUUID() }
  await c.db.items.insertOne({ ...item })
  return item
}

async function rangedMeals(db, from, to) {
  await ensureWeeklyMeals(db, from, to)
  return rows(db.meals, { date: dateFilter(from, to) })
}

export const adminRoutes = [
  admin('GET', '/weekly-menu', ({ db }) => latestWeeklyMenu(db)),
  admin('PUT', '/weekly-menu', async (c) => {
    const body = await payload(c, s.weeklyMealInput)
    const count = await c.db.items.countDocuments({ id: { $in: body.itemIds } })
    if (count !== body.itemIds.length) throw new Problem(400, 'Choose existing menu items only once.')
    await saveWeeklyMenu(c.db, body)
    return { ok: true }
  }),
  admin('GET', '/meals', listMeals),
  admin('POST', '/meals', saveMeal),
  admin('PUT', '/meals/:id', saveMeal),
  admin('GET', '/items', ({ db }) => rows(db.items, {}, { name: 1 })),
  admin('POST', '/items', saveItem),
  admin('PUT', '/items/:id', saveItem),
  admin('GET', '/announcements', ({ db }) => rows(db.announcements, {}, { startsAt: -1 })),
  admin('POST', '/announcements', async (c) => {
    const body = await payload(c, s.announcementInput)
    const entry = {
      ...body,
      id: randomUUID(),
      startsAt: iso(body.startsAt),
      endsAt: iso(body.endsAt),
    }
    await c.db.announcements.insertOne({ ...entry })
    return entry
  }),
  admin('DELETE', '/announcements/:id', async ({ db, id }) => {
    if (!(await db.announcements.deleteOne({ id })).deletedCount) throw new Problem(404, 'Announcement not found.')
    return { ok: true }
  }),
  admin('GET', '/issues', async ({ db }) => {
    const issues = await rows(db.issues, {}, { createdAt: -1 })
    const mealIds = [...new Set(issues.flatMap((issue) => (issue.mealId ? [issue.mealId] : [])))]
    const meals = mealIds.length
      ? await rows(db.meals, { id: { $in: mealIds } }, undefined, {
          _id: 0,
          id: 1,
          date: 1,
          slot: 1,
        })
      : []
    return adminIssueViews(issues, meals)
  }),
  admin('PATCH', '/issues/:id', async (c) => {
    const body = await payload(c, s.issueSchema.pick({ status: true }))
    return found(
      await c.db.issues.findOneAndUpdate(
        { id: c.id },
        { $set: body },
        { projection: { _id: 0 }, returnDocument: 'after' },
      ),
    )
  }),
  admin('GET', '/polls', async ({ db, user }) => {
    const polls = await rows(db.polls, {}, { closesAt: -1 })
    const data = await pollData(db, polls)
    return polls.map((poll) => pollView(data, poll, user))
  }),
  admin('POST', '/polls', async (c) => {
    const body = await payload(c, s.pollInput)
    validDay(body.date)
    if (Date.parse(body.closesAt) <= Date.now())
      throw new Problem(400, 'Choose a closing time in the future.')
    const poll = {
      ...body,
      id: randomUUID(),
      closesAt: iso(body.closesAt),
      options: [...s.pollOptions],
      base: { veg: 0, non_veg: 0, skip: 0 },
    }
    await c.db.polls.insertOne({ ...poll })
    return pollView({ votes: [] }, poll, c.user)
  }),
  admin('GET', '/dashboard', async ({ db, url, config }) => {
    const to = today()
    const requested = Number(url.searchParams.get('range') ?? 7)
    const range = Number.isInteger(requested) ? Math.min(91, Math.max(1, requested)) : 7
    const from = shift(to, 1 - range)
    const meals = await rangedMeals(db, from, to)
    const data = await mealData(db, meals, [from, to])
    return dashboardView(data, from, to, config.deviationThreshold)
  }),
  admin('GET', '/budget', async ({ db, url, config }) => {
    const [from, to] = dateRange(url)
    const meals = await rangedMeals(db, from, to)
    const ids = [...new Set(meals.flatMap((meal) => meal.itemIds))]
    const items = await rows(db.items, { id: { $in: ids } })
    return budgetView({ meals, items }, from, to, config.dailyBudget)
  }),
  admin('GET', '/reports/monthly', async ({ db, url, user, config }) => {
    const month = url.searchParams.get('month') ?? today().slice(0, 7)
    const from = validDay(month + '-01')
    const monthEnd = new Date(from + 'T00:00:00Z')
    monthEnd.setUTCMonth(monthEnd.getUTCMonth() + 1, 0)
    const to = monthEnd.toISOString().slice(0, 10)
    const meals = await rangedMeals(db, from, to)
    const [data, items, suggestions, favourites] = await Promise.all([
      mealData(db, meals, [from, to]),
      rows(db.items),
      rows(db.suggestions),
      rows(db.favourites, {}, undefined, { _id: 1, itemIds: 1 }),
    ])
    return monthlyView(
      { ...data, items, suggestions, favourites: favouriteEntries(favourites) },
      user,
      month,
      config.dailyBudget,
      config.deviationThreshold,
    )
  }),
]
