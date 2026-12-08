import type { Budget, Meal, User } from '../shared/api/schema'
import { average, at, confirmed, dayAt, mealCost, times } from '../shared/lib/dates'
import { categories } from '../shared/api/schema'
import type { Database, StoredMeal, StoredPoll } from './seed'
export const itemsFor = (db: Database, meal: StoredMeal) =>
  meal.itemIds.flatMap((id) => db.items.filter((item) => item.id === id))
export const between = (value: string, from: string, to: string) => value >= from && value <= to
export const deviationView = (value: Database['deviations'][number]) => {
  const { reporters, ...deviation } = value
  return { ...deviation, reportCount: new Set(reporters).size, confirmed: confirmed(reporters) }
}
export function mealView(db: Database, meal: StoredMeal, user: User): Meal {
  const ratings = db.ratings.filter((r) => r.mealId === meal.id)
  const stars = ratings.flatMap((r) => (r.stars === null ? [] : [r.stars]))
  const mine = ratings.find((r) => r.userId === user.id)
  const deviations = db.deviations.filter((d) => d.mealId === meal.id).map(deviationView)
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
export function budgetView(db: Database, from: string, to: string): Budget[] {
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
        targetBudget: 32000,
        plannedCost: perMealCost.reduce((sum, m) => sum + m.cost, 0),
        perMealCost,
      }
    })
}
export function dashboardView(db: Database, from: string, to: string) {
  const meals = db.meals.filter((m) => between(m.date, from, to))
  const ids = new Set(meals.map((m) => m.id))
  const ratings = db.ratings.filter((r) => ids.has(r.mealId))
  const issues = db.issues.filter((i) => between(dayAt(new Date(i.createdAt)), from, to))
  const deviations = db.deviations.filter((d) => ids.has(d.mealId)).map(deviationView)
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
