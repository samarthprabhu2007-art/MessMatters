import type { z } from 'zod'
import type {
  Announcement,
  Budget,
  Issue,
  Meal,
  MenuItem,
  Poll,
  PollOption,
  User,
  WeeklyMeal,
  mealInput,
  ratingSchema,
} from './schema'
import { categories, slots } from './schema.ts'
import { average, at, confirmed, dayAt, mealCost, times } from '../lib/dates.ts'

export type StoredMeal = z.infer<typeof mealInput> & { id: string }
export type StoredPoll = Omit<Poll, 'myVote' | 'counts'> & { base: Poll['counts'] }
export type Database = {
  items: MenuItem[]
  meals: StoredMeal[]
  weeklyMenu?: WeeklyMeal[]
  ratings: z.infer<typeof ratingSchema>[]
  issues: Issue[]
  deviations: {
    id: string
    mealId: string
    plannedItemId: string
    servedText: string
    reporters: string[]
  }[]
  announcements: Announcement[]
  suggestions: {
    id: string
    text: string
    voters: string[]
    status: 'new' | 'considered' | 'added'
  }[]
  favourites: { userId: string; itemId: string }[]
  polls: StoredPoll[]
  votes: { pollId: string; userId: string; option: PollOption }[]
}
export const itemsFor = (db: Database, meal: StoredMeal) =>
  meal.itemIds.flatMap((id) => db.items.filter((item) => item.id === id))
export const between = (value: string, from: string, to: string) => value >= from && value <= to
export function adminIssueViews(
  issues: Issue[],
  meals: Pick<StoredMeal, 'id' | 'date' | 'slot'>[],
) {
  const mealsById = new Map(meals.map(({ id, date, slot }) => [id, { date, slot }]))
  return issues.map((issue) => ({
    ...issue,
    meal: issue.mealId ? mealsById.get(issue.mealId) : undefined,
  }))
}

export const deviationView = (value: Database['deviations'][number], threshold = 3) => {
  const { reporters, ...deviation } = value
  return {
    ...deviation,
    reportCount: new Set(reporters).size,
    confirmed: confirmed(reporters, threshold),
  }
}
export function mealView(db: Database, meal: StoredMeal, user: User, deviationThreshold = 3): Meal {
  const ratings = db.ratings.filter((r) => r.mealId === meal.id)
  const stars = ratings.flatMap((r) => (r.stars === null ? [] : [r.stars]))
  const mine = ratings.find((r) => r.userId === user.id)
  const deviations = db.deviations
    .filter((d) => d.mealId === meal.id)
    .map((entry) => deviationView(entry, deviationThreshold))
  return {
    ...meal,
    items: itemsFor(db, meal),
    startsAt: at(meal.date, times[meal.slot][0]),
    endsAt: at(meal.date, times[meal.slot][1]),
    average: average(stars),
    ratingsCount: ratings.length,
    deviationCount: deviations.filter((d) => d.confirmed).length,
    myRating: mine ? { stars: mine.stars, liked: mine.liked } : null,
    distribution: [1, 2, 3, 4, 5].map((n) => stars.filter((s) => s === n).length),
    deviations,
    issues: db.issues
      .filter((i) => i.mealId === meal.id)
      .map(({ photoUrl, ...issue }) => {
        void photoUrl
        return issue
      }),
  }
}
export function pollView(db: Database, poll: StoredPoll, user: User) {
  const votes = db.votes.filter((v) => v.pollId === poll.id)
  const { base, ...publicPoll } = poll
  const counts = { ...base }
  for (const vote of votes) counts[vote.option]++
  return { ...publicPoll, counts, myVote: votes.find((v) => v.userId === user.id)?.option ?? null }
}
export function suggestionView(value: Database['suggestions'][number], user: User) {
  const { voters, ...suggestion } = value
  return { ...suggestion, votes: voters.length, voted: voters.includes(user.id) }
}
export function favouritesView(db: Database, user: User, day: string) {
  return db.favourites
    .filter((f) => f.userId === user.id)
    .flatMap((f) => {
      const item = db.items.find((i) => i.id === f.itemId)
      if (!item) return []
      const meal = db.meals
        .filter(
          (m) =>
            m.date >= day &&
            m.itemIds.includes(f.itemId) &&
            Date.parse(at(m.date, times[m.slot][1])) >= Date.now(),
        )
        .sort((a, b) => at(a.date, times[a.slot][0]).localeCompare(at(b.date, times[b.slot][0])))[0]
      return [{ item, nextMeal: meal ? { id: meal.id, date: meal.date, slot: meal.slot } : null }]
    })
}
export function budgetView(db: Database, from: string, to: string, targetBudget = 32000): Budget[] {
  const meals = db.meals.filter((m) => between(m.date, from, to))
  return Array.from(new Set(meals.map((m) => m.date)))
    .sort()
    .map((date) => {
      const perMealCost = meals
        .filter((m) => m.date === date)
        .map((m) => ({
          slot: m.slot,
          servings: m.servings,
          cost: mealCost(itemsFor(db, m), m.servings),
        }))
      return {
        date,
        targetBudget,
        plannedCost: perMealCost.reduce((sum, m) => sum + m.cost, 0),
        perMealCost,
      }
    })
}
export function dashboardView(db: Database, from: string, to: string, deviationThreshold = 3) {
  const meals = db.meals.filter((m) => between(m.date, from, to))
  const ids = new Set(meals.map((m) => m.id))
  const ratings = db.ratings.filter((r) => ids.has(r.mealId))
  const issues = db.issues.filter((i) => between(dayAt(new Date(i.createdAt)), from, to))
  const deviations = db.deviations
    .filter((d) => ids.has(d.mealId))
    .map((entry) => deviationView(entry, deviationThreshold))
  const forMeal = (id: string) =>
    ratings.filter((r) => r.mealId === id && r.stars !== null).flatMap((r) => r.stars ?? [])
  const ranked = meals
    .flatMap((m) => {
      const scores = forMeal(m.id),
        avg = average(scores)
      return avg === null
        ? []
        : [
            {
              id: m.id,
              date: m.date,
              slot: m.slot,
              name: itemsFor(db, m)[0]?.name ?? m.slot,
              average: avg,
              count: scores.length,
            },
          ]
    })
    .sort((a, b) => b.average - a.average || b.count - a.count)
  const trend = Array.from(new Set(meals.map((m) => m.date)))
    .sort()
    .flatMap((date) => {
      const scores = meals.filter((m) => m.date === date).flatMap((m) => forMeal(m.id)),
        avg = average(scores)
      return avg === null ? [] : [{ date, average: avg, count: scores.length }]
    })
  return {
    average: average(ratings.flatMap((r) => r.stars ?? [])),
    responses: ratings.length,
    issues: issues.length,
    deviations: deviations.length,
    confirmedDeviations: deviations.filter((d) => d.confirmed).length,
    trend,
    categories: categories.map((name) => ({
      name,
      count: issues.filter((i) => i.category === name).length,
    })),
    best: ranked.slice(0, 5),
    worst: [...ranked].reverse().slice(0, 5),
  }
}

export function monthlyView(
  db: Database,
  user: User,
  month: string,
  targetBudget = 32000,
  deviationThreshold = 3,
) {
  const from = month + '-01',
    to = month + '-31'
  const mealIds = new Set(db.meals.filter((m) => between(m.date, from, to)).map((m) => m.id))
  const items = db.items
    .flatMap((item) => {
      const containing = new Set(
        db.meals.filter((m) => mealIds.has(m.id) && m.itemIds.includes(item.id)).map((m) => m.id),
      )
      const scores = db.ratings
        .filter((r) => containing.has(r.mealId))
        .flatMap((r) => r.stars ?? [])
      const avg = average(scores)
      return avg === null ? [] : [{ name: item.name, average: avg, count: scores.length }]
    })
    .sort((a, b) => b.average - a.average || b.count - a.count)
  const slotRatings = slots.flatMap((slot) => {
    const ids = new Set(
      db.meals.filter((m) => m.slot === slot && mealIds.has(m.id)).map((m) => m.id),
    )
    const scores = db.ratings.filter((r) => ids.has(r.mealId)).flatMap((r) => r.stars ?? [])
    const avg = average(scores)
    return avg === null ? [] : [{ slot, average: avg, count: scores.length }]
  })
  return {
    month,
    slots: slotRatings,
    dashboard: dashboardView(db, from, to, deviationThreshold),
    items,
    issues: db.issues
      .filter((i) => between(dayAt(new Date(i.createdAt)), from, to))
      .map(({ id, mealId, category, text, status, createdAt }) => ({
        id,
        mealId,
        category,
        text,
        status,
        createdAt,
      })),
    deviations: db.deviations
      .filter((d) => mealIds.has(d.mealId))
      .map((d) => ({
        ...deviationView(d, deviationThreshold),
        itemName: db.items.find((i) => i.id === d.plannedItemId)?.name ?? 'Menu item',
      }))
      .filter((d) => d.confirmed),
    suggestions: db.suggestions
      .map((x) => suggestionView(x, user))
      .sort((a, b) => b.votes - a.votes),
    favourites: db.items
      .flatMap((i) => {
        const count = db.favourites.filter((f) => f.itemId === i.id).length
        return count ? [{ name: i.name, count }] : []
      })
      .sort((a, b) => b.count - a.count),
    budget: budgetView(db, from, to, targetBudget),
  }
}
