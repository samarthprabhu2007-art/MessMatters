import { randomUUID } from 'node:crypto'
import { ensureWeeklyMeals } from './weekly.mjs'
import { z } from 'zod'
import * as s from '../../src/shared/api/schema.ts'
import { at, ratingWindow, times, today } from '../../src/shared/lib/dates.ts'
import {
  deviationView,
  favouritesView,
  mealView,
  pollView,
  suggestionView,
} from '../../src/shared/api/views.ts'
import {
  dateFilter,
  dateRange,
  favouriteData,
  groupDeviations,
  mealData,
  pollData,
  recordKey,
  row,
  rows,
  toggleArray,
} from './data.mjs'
import { found, jsonBody, Problem, route, valid } from './http.mjs'

const get = (path, fn) => route('GET', path, 'user', fn)
const write = (method, path, fn) => route(method, path, 'student', fn)
const find = async (collection, id) => found(await row(collection, id))
const voteInput = z.object({ option: z.enum(s.pollOptions) })
const payload = async (c, schema, limit) => valid(schema, await jsonBody(c.request, limit))
const activePoll = (poll) => Date.parse(poll.closesAt) > Date.now()

export async function listMeals({ db, url, user, config }) {
  const [from, to] = dateRange(url)
  await ensureWeeklyMeals(db, from, to)
  const meals = await rows(db.meals, { date: dateFilter(from, to) }, { date: 1, slot: 1 })
  const data = await mealData(db, meals)
  return meals
    .map((meal) => mealView(data, meal, user, config.deviationThreshold))
    .sort((a, b) => a.startsAt.localeCompare(b.startsAt))
}

function validatePhoto(photo) {
  if (!photo) return
  const match = /^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/]+={0,2})$/.exec(photo)
  if (!match) throw new Problem(400, 'Upload a JPEG, PNG or WebP image.')
  const [, format, encoded] = match
  const bytes = Buffer.from(encoded, 'base64')
  if (bytes.length > 1024 * 1024 || bytes.toString('base64') !== encoded) {
    throw new Problem(400, 'Upload a valid image under 1 MB.')
  }
  const signatures = {
    jpeg: () => bytes.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff])),
    png: () => bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])),
    webp: () =>
      bytes.toString('ascii', 0, 4) === 'RIFF' && bytes.toString('ascii', 8, 12) === 'WEBP',
  }
  if (!signatures[format]())
    throw new Problem(400, 'The image type does not match the file contents.')
}

export const studentRoutes = [
  get('/meals', listMeals),
  get('/meals/:id', async ({ db, id, user, config }) => {
    const initial = await find(db.meals, id)
    await ensureWeeklyMeals(db, initial.date, initial.date)
    const meal = await find(db.meals, id)
    return mealView(await mealData(db, [meal]), meal, user, config.deviationThreshold)
  }),
  write('PUT', '/meals/:id/rating', async (c) => {
    const body = await payload(c, s.ratingInput)
    const meal = await find(c.db.meals, c.id)
    if (ratingWindow(meal.date, at(meal.date, times[meal.slot][0])) !== 'open') {
      throw new Problem(409, 'Ratings are open from meal start until midnight.')
    }
    const now = new Date().toISOString()
    await c.db.ratings.updateOne(
      { _id: recordKey(c.id, c.user.id) },
      {
        $set: { ...body, updatedAt: now },
        $setOnInsert: { id: randomUUID(), mealId: c.id, userId: c.user.id, createdAt: now },
      },
      { upsert: true },
    )
    return body
  }),
  write('POST', '/meals/:id/issues', async (c) => {
    const body = await payload(c, s.issueInput, 1_550_000)
    validatePhoto(body.photoUrl)
    await find(c.db.meals, c.id)
    const issue = {
      ...body,
      id: randomUUID(),
      mealId: c.id,
      status: 'open',
      createdAt: new Date().toISOString(),
    }
    await c.db.issues.insertOne({ ...issue })
    return issue
  }),
  write('POST', '/meals/:id/deviations', async (c) => {
    const body = await payload(c, s.deviationInput)
    const meal = await find(c.db.meals, c.id)
    if (!meal.itemIds.includes(body.plannedItemId))
      throw new Problem(400, 'Choose a planned item from this meal.')
    const key = recordKey(c.id, body.plannedItemId, c.user.id)
    const report = { ...body, mealId: c.id, userId: c.user.id, updatedAt: new Date() }
    await c.db.deviationReports.updateOne({ _id: key }, { $set: report }, { upsert: true })
    const matching = await rows(c.db.deviationReports, {
      mealId: c.id,
      plannedItemId: body.plannedItemId,
    })
    const target = body.servedText.toLowerCase()
    const group = groupDeviations(
      [...matching, report].filter((entry) => entry.servedText.toLowerCase() === target),
    )[0]
    return deviationView(group, c.config.deviationThreshold)
  }),
  get('/announcements', async ({ db }) => {
    const now = new Date().toISOString()
    return rows(
      db.announcements,
      { startsAt: { $lte: now }, endsAt: { $gt: now } },
      { pinned: -1, startsAt: -1 },
    )
  }),
  get('/suggestions', async ({ db, user }) =>
    (await rows(db.suggestions))
      .map((entry) => suggestionView(entry, user))
      .sort((a, b) => b.votes - a.votes),
  ),
  write('POST', '/suggestions', async (c) => {
    const body = await payload(c, s.suggestionInput)
    const entry = { ...body, id: randomUUID(), voters: [], status: 'new' }
    await c.db.suggestions.insertOne({ ...entry })
    return suggestionView(entry, c.user)
  }),
  write('POST', '/suggestions/:id/vote', async ({ db, id, user }) => {
    const entry = found(
      await db.suggestions.findOneAndUpdate({ id }, toggleArray('voters', user.id), {
        projection: { _id: 0 },
        returnDocument: 'after',
      }),
    )
    return suggestionView(entry, user)
  }),
  get('/favourites', async ({ db, user }) =>
    favouritesView(await favouriteData(db, user.id), user, today()),
  ),
  write('PUT', '/favourites/:id', async ({ db, user, id }) => {
    await find(db.items, id)
    await db.favourites.updateOne({ _id: user.id }, toggleArray('itemIds', id), { upsert: true })
    return favouritesView(await favouriteData(db, user.id), user, today())
  }),
  get('/polls/active', async ({ db, user }) => {
    const polls = await rows(
      db.polls,
      { closesAt: { $gt: new Date().toISOString() } },
      { closesAt: 1 },
    )
    const data = await pollData(db, polls)
    return polls.map((poll) => pollView(data, poll, user))
  }),
  get('/polls/:id', async ({ db, id, user }) => {
    const poll = await find(db.polls, id)
    return pollView(await pollData(db, [poll]), poll, user)
  }),
  write('PUT', '/polls/:id/vote', async (c) => {
    const { option } = await payload(c, voteInput)
    const poll = await find(c.db.polls, c.id)
    if (!activePoll(poll)) throw new Problem(409, 'Voting for this poll has closed.')
    if (!poll.options.includes(option)) throw new Problem(400, 'This option is unavailable.')
    await c.db.votes.updateOne(
      { _id: recordKey(c.id, c.user.id) },
      { $set: { pollId: c.id, userId: c.user.id, option } },
      { upsert: true },
    )
    return pollView(await pollData(c.db, [poll]), poll, c.user)
  }),
]
