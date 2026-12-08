import { http, HttpResponse } from 'msw'
import { z } from 'zod'
import { apiBase, env } from '../shared/api/env'
import * as s from '../shared/api/schema'
import { average, dayAt, ratingWindow, shift, today } from '../shared/lib/dates'
import { admin, database, save, student, type Database, type StoredPoll } from './seed'
import {
  between,
  budgetView,
  dashboardView,
  deviationView,
  favouritesView,
  mealView,
  pollView,
  suggestionView,
} from './views'
const sessionKey = 'mess-demo-session'
const user = () =>
  localStorage.getItem(sessionKey) === admin.id
    ? admin
    : localStorage.getItem(sessionKey) === student.id
      ? student
      : null
const json = (value: unknown) => HttpResponse.json(value as never)
class Problem extends Error {
  constructor(
    message: string,
    public status = 400,
  ) {
    super(message)
  }
}
const ensure = <T>(value: T | undefined | null, message = 'This record could not be found.'): T => {
  if (value == null) throw new Problem(message, 404)
  return value
}
async function payload<T>(request: Request, schema: z.ZodType<T>) {
  const result = schema.safeParse(await request.json().catch(() => null))
  if (!result.success)
    throw new Problem(result.error.issues[0]?.message ?? 'Check the submitted values.')
  return result.data
}
type Context = {
  db: Database
  person: s.User
  params: Record<string, string | readonly string[] | undefined>
  request: Request
  url: URL
}
type Handler = (context: Context) => unknown | Promise<unknown>
const route = (method: typeof http.get, path: string, access: 'student' | 'admin', fn: Handler) =>
  method(apiBase + path, async ({ request, params }) => {
    try {
      const person = user()
      if (!person) throw new Problem('Please sign in.', 401)
      if (access === 'admin' && person.role !== 'mess_admin')
        throw new Problem('Mess administrator access required.', 403)
      const run = async () => {
        if (request.method !== 'GET' && user()?.id !== person.id)
          throw new Problem('Please sign in.', 401)
        const db = database()
        const response = await fn({ db, person, request, params, url: new URL(request.url) })
        if (request.method !== 'GET') save(db)
        return json(response)
      }
      return request.method !== 'GET' && navigator.locks
        ? await navigator.locks.request('mess-demo-write', run)
        : await run()
    } catch (error) {
      return HttpResponse.json(
        {
          message:
            error instanceof Problem ? error.message : 'Something went wrong. Please try again.',
        },
        { status: error instanceof Problem ? error.status : 500 },
      )
    }
  })
const id = (params: Context['params']) => String(params.id)
const uid = () => crypto.randomUUID()
const mealFor = (c: Context) => ensure(c.db.meals.find((m) => m.id === id(c.params)))
const pollFor = (c: Context) => ensure(c.db.polls.find((m) => m.id === id(c.params)))
const dateRange = (url: URL) =>
  [url.searchParams.get('from') ?? today(), url.searchParams.get('to') ?? today()] as const
const meals = (c: Context) => {
  const [from, to] = dateRange(c.url)
  return c.db.meals.filter((m) => between(m.date, from, to)).map((m) => mealView(c.db, m, c.person))
}
const openPoll = (p: StoredPoll) => Date.parse(p.closesAt) > Date.now()
const g = (path: string, fn: Handler) => route(http.get, path, 'student', fn)
const a = (method: typeof http.get, path: string, fn: Handler) =>
  route(method, '/admin' + path, 'admin', fn)
const write = (method: typeof http.get, path: string, fn: Handler) =>
  route(method, path, 'student', fn)
const upsertMeal =
  (editing: boolean): Handler =>
  async (c) => {
    const body = await payload(c.request, s.mealInput)
    const current = editing ? mealFor(c) : undefined
    if (
      c.db.meals.some((m) => m.date === body.date && m.slot === body.slot && m.id !== current?.id)
    )
      throw new Problem('That date and meal slot already has a menu.', 409)
    if (body.itemIds.some((itemId) => !c.db.items.some((item) => item.id === itemId)))
      throw new Problem('Choose existing menu items.')
    const entry = { ...body, id: current?.id ?? uid() }
    if (current) Object.assign(current, entry)
    else c.db.meals.push(entry)
    return mealView(c.db, entry, c.person)
  }
const upsertItem =
  (editing: boolean): Handler =>
  async (c) => {
    const body = await payload(c.request, s.itemInput)
    const current = editing ? ensure(c.db.items.find((i) => i.id === id(c.params))) : undefined
    const entry = { ...body, id: current?.id ?? uid() }
    if (current) Object.assign(current, entry)
    else c.db.items.push(entry)
    return entry
  }
export const handlers = [
  http.post(apiBase + '/auth/google', async ({ request }) => {
    const body = (await request.json().catch(() => null)) as { idToken?: string } | null
    const email = body?.idToken?.replace(/^demo:/, '')
    if (!email?.endsWith('@' + env.VITE_ALLOWED_EMAIL_DOMAIN))
      return HttpResponse.json(
        { message: 'Sign in with your @' + env.VITE_ALLOWED_EMAIL_DOMAIN + ' account.' },
        { status: 403 },
      )
    const person = [student, admin].find((p) => p.email === email)
    if (!person || !body?.idToken?.startsWith('demo:'))
      return HttpResponse.json(
        { message: 'Use a demo account while the mock API is active.' },
        { status: 403 },
      )
    localStorage.setItem(sessionKey, person.id)
    return json(person)
  }),
  write(http.post, '/auth/logout', () => {
    localStorage.removeItem(sessionKey)
    return { ok: true }
  }),
  g('/me', (c) => c.person),
  g('/meals', meals),
  g('/meals/:id', (c) => mealView(c.db, mealFor(c), c.person)),
  write(http.put, '/meals/:id/rating', async (c) => {
    const meal = mealView(c.db, mealFor(c), c.person)
    if (ratingWindow(meal.date, meal.startsAt) !== 'open')
      throw new Problem('Ratings are open from meal start until midnight.', 409)
    const body = await payload(c.request, s.ratingInput),
      now = new Date().toISOString()
    const current = c.db.ratings.find((r) => r.mealId === meal.id && r.userId === c.person.id)
    if (current) Object.assign(current, body, { updatedAt: now })
    else
      c.db.ratings.push({
        ...body,
        id: uid(),
        mealId: meal.id,
        userId: c.person.id,
        createdAt: now,
        updatedAt: now,
      })
    return body
  }),
  write(http.post, '/meals/:id/issues', async (c) => {
    const meal = mealFor(c),
      body = await payload(c.request, s.issueInput)
    const issue: s.Issue = {
      ...body,
      id: uid(),
      mealId: meal.id,
      status: 'open',
      createdAt: new Date().toISOString(),
    }
    c.db.issues.unshift(issue)
    return issue
  }),
  write(http.post, '/meals/:id/deviations', async (c) => {
    const meal = mealFor(c),
      body = await payload(c.request, s.deviationInput)
    if (!meal.itemIds.includes(body.plannedItemId))
      throw new Problem('Choose a planned item from this meal.')
    const prior = c.db.deviations.find(
      (d) =>
        d.mealId === meal.id &&
        d.plannedItemId === body.plannedItemId &&
        d.reporters.includes(c.person.id),
    )
    if (prior && prior.servedText.toLowerCase() === body.servedText.toLowerCase())
      return deviationView(prior)
    if (prior) prior.reporters = prior.reporters.filter((person) => person !== c.person.id)
    const current = c.db.deviations.find(
      (d) =>
        d.mealId === meal.id &&
        d.plannedItemId === body.plannedItemId &&
        d.servedText.toLowerCase() === body.servedText.toLowerCase(),
    )
    if (current) {
      current.reporters.push(c.person.id)
      c.db.deviations = c.db.deviations.filter((d) => d.reporters.length)
      return deviationView(current)
    }
    const entry = { ...body, id: uid(), mealId: meal.id, reporters: [c.person.id] }
    c.db.deviations.push(entry)
    c.db.deviations = c.db.deviations.filter((d) => d.reporters.length)
    return deviationView(entry)
  }),
  g('/announcements', (c) =>
    c.db.announcements
      .filter((a) => Date.parse(a.startsAt) <= Date.now() && Date.parse(a.endsAt) > Date.now())
      .sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.startsAt.localeCompare(a.startsAt)),
  ),
  g('/suggestions', (c) =>
    c.db.suggestions.map((x) => suggestionView(x, c.person)).sort((a, b) => b.votes - a.votes),
  ),
  write(http.post, '/suggestions', async (c) => {
    const body = await payload(c.request, s.suggestionInput)
    const entry = { ...body, id: uid(), voters: [], status: 'new' as const }
    c.db.suggestions.unshift(entry)
    return suggestionView(entry, c.person)
  }),
  write(http.post, '/suggestions/:id/vote', (c) => {
    const entry = ensure(c.db.suggestions.find((x) => x.id === id(c.params)))
    entry.voters = entry.voters.includes(c.person.id)
      ? entry.voters.filter((x) => x !== c.person.id)
      : [...entry.voters, c.person.id]
    return suggestionView(entry, c.person)
  }),
  g('/favourites', (c) => favouritesView(c.db, c.person, today())),
  write(http.put, '/favourites/:id', (c) => {
    const item = ensure(c.db.items.find((i) => i.id === id(c.params)))
    const index = c.db.favourites.findIndex((f) => f.itemId === item.id && f.userId === c.person.id)
    if (index >= 0) c.db.favourites.splice(index, 1)
    else c.db.favourites.push({ itemId: item.id, userId: c.person.id })
    return favouritesView(c.db, c.person, today())
  }),
  g('/polls/active', (c) => c.db.polls.filter(openPoll).map((p) => pollView(c.db, p, c.person))),
  g('/polls/:id', (c) => pollView(c.db, pollFor(c), c.person)),
  write(http.put, '/polls/:id/vote', async (c) => {
    const poll = pollFor(c),
      { option } = await payload(c.request, z.object({ option: z.enum(s.pollOptions) }))
    if (!openPoll(poll)) throw new Problem('Voting for this poll has closed.', 409)
    if (!poll.options.includes(option)) throw new Problem('This option is unavailable.')
    const prior = c.db.votes.find((v) => v.pollId === poll.id && v.userId === c.person.id)
    if (prior) prior.option = option
    else c.db.votes.push({ pollId: poll.id, userId: c.person.id, option })
    return pollView(c.db, poll, c.person)
  }),
  a(http.get, '/meals', meals),
  a(http.post, '/meals', upsertMeal(false)),
  a(http.put, '/meals/:id', upsertMeal(true)),
  a(http.get, '/items', (c) => c.db.items),
  a(http.post, '/items', upsertItem(false)),
  a(http.put, '/items/:id', upsertItem(true)),
  a(http.get, '/announcements', (c) =>
    c.db.announcements.toSorted((a, b) => b.startsAt.localeCompare(a.startsAt)),
  ),
  a(http.post, '/announcements', async (c) => {
    const body = await payload(c.request, s.announcementInput),
      entry = { ...body, id: uid() }
    c.db.announcements.unshift(entry)
    return entry
  }),
  a(http.get, '/issues', (c) => c.db.issues),
  a(http.patch, '/issues/:id', async (c) => {
    const issue = ensure(c.db.issues.find((i) => i.id === id(c.params)))
    Object.assign(issue, await payload(c.request, s.issueSchema.pick({ status: true })))
    return issue
  }),
  a(http.get, '/polls', (c) => c.db.polls.map((p) => pollView(c.db, p, c.person))),
  a(http.post, '/polls', async (c) => {
    const body = await payload(c.request, s.pollInput)
    if (Date.parse(body.closesAt) <= Date.now())
      throw new Problem('Choose a closing time in the future.')
    const entry = {
      ...body,
      id: uid(),
      options: [...s.pollOptions],
      base: { veg: 0, non_veg: 0, skip: 0 },
    }
    c.db.polls.unshift(entry)
    return pollView(c.db, entry, c.person)
  }),
  a(http.get, '/dashboard', (c) =>
    dashboardView(
      c.db,
      shift(today(), -Math.min(90, Math.max(0, Number(c.url.searchParams.get('range')) - 1 || 6))),
      today(),
    ),
  ),
  a(http.get, '/budget', (c) => budgetView(c.db, ...dateRange(c.url))),
  a(http.get, '/reports/monthly', (c) => {
    const month = c.url.searchParams.get('month') ?? today().slice(0, 7)
    if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) throw new Problem('Choose a valid month.')
    const from = month + '-01',
      to = month + '-31'
    const mealIds = new Set(c.db.meals.filter((m) => between(m.date, from, to)).map((m) => m.id))
    const items = c.db.items
      .flatMap((item) => {
        const containing = new Set(
          c.db.meals
            .filter((m) => mealIds.has(m.id) && m.itemIds.includes(item.id))
            .map((m) => m.id),
        )
        const scores = c.db.ratings
          .filter((r) => containing.has(r.mealId))
          .flatMap((r) => r.stars ?? [])
        const avg = average(scores)
        return avg === null ? [] : [{ name: item.name, average: avg, count: scores.length }]
      })
      .sort((a, b) => b.average - a.average || b.count - a.count)
    const slotRatings = s.slots.flatMap((slot) => {
      const ids = new Set(
        c.db.meals.filter((m) => m.slot === slot && mealIds.has(m.id)).map((m) => m.id),
      )
      const scores = c.db.ratings.filter((r) => ids.has(r.mealId)).flatMap((r) => r.stars ?? [])
      const avg = average(scores)
      return avg === null ? [] : [{ slot, average: avg, count: scores.length }]
    })
    return {
      month,
      slots: slotRatings,
      dashboard: dashboardView(c.db, from, to),
      items,
      issues: c.db.issues
        .filter((i) => between(dayAt(new Date(i.createdAt)), from, to))
        .map(({ id, mealId, category, text, status, createdAt }) => ({
          id,
          mealId,
          category,
          text,
          status,
          createdAt,
        })),
      deviations: c.db.deviations
        .filter((d) => mealIds.has(d.mealId))
        .map((d) => ({
          ...deviationView(d),
          itemName: c.db.items.find((i) => i.id === d.plannedItemId)?.name ?? 'Menu item',
        }))
        .filter((d) => d.confirmed),
      suggestions: c.db.suggestions
        .map((x) => suggestionView(x, c.person))
        .sort((a, b) => b.votes - a.votes),
      favourites: c.db.items
        .flatMap((i) => {
          const count = c.db.favourites.filter((f) => f.itemId === i.id).length
          return count ? [{ name: i.name, count }] : []
        })
        .sort((a, b) => b.count - a.count),
      budget: budgetView(c.db, from, to),
    }
  }),
]
