import { createHash } from 'node:crypto'
import { at, shift, today } from '../../src/shared/lib/dates.ts'
import { Problem } from './http.mjs'
import { ensureWeeklyMeals } from './weekly.mjs'

export const rows = (collection, filter = {}, sort, projection = { _id: 0 }) => {
  const cursor = collection.find(filter, { projection })
  return (sort ? cursor.sort(sort) : cursor).toArray()
}

export const row = (collection, id) => collection.findOne({ id }, { projection: { _id: 0 } })
export const recordKey = (...parts) => JSON.stringify(parts)
export const dateFilter = (from, to) => ({ $gte: from, $lte: to })

export function validDay(day) {
  const time = Date.parse(day + 'T00:00:00Z')
  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(day) ||
    !Number.isFinite(time) ||
    new Date(time).toISOString().slice(0, 10) !== day ||
    day < '1900-01-01' ||
    day > '9998-12-31'
  ) {
    throw new Problem(400, 'Choose a valid date.')
  }
  return day
}

export function dateRange(url) {
  const from = validDay(url.searchParams.get('from') ?? today())
  const to = validDay(url.searchParams.get('to') ?? from)
  if (from > to) throw new Problem(400, 'The end date must be on or after the start date.')
  return [from, to]
}

export function groupDeviations(reports) {
  const groups = new Map()
  for (const report of reports) {
    const key = recordKey(report.mealId, report.plannedItemId, report.servedText.toLowerCase())
    let group = groups.get(key)
    if (!group) {
      group = {
        id: createHash('sha256').update(key).digest('hex'),
        mealId: report.mealId,
        plannedItemId: report.plannedItemId,
        servedText: report.servedText,
        reporters: [],
      }
      groups.set(key, group)
    }
    group.reporters.push(report.userId)
  }
  return [...groups.values()]
}

export async function mealData(db, meals, issueDates) {
  const mealId = { $in: meals.map((meal) => meal.id) }
  const itemId = { $in: [...new Set(meals.flatMap((meal) => meal.itemIds))] }
  const issueFilter = issueDates
    ? {
        createdAt: { $gte: at(issueDates[0], '00:00'), $lt: at(shift(issueDates[1], 1), '00:00') },
      }
    : { mealId }
  const [items, ratings, issues, reports] = await Promise.all([
    rows(db.items, { id: itemId }),
    rows(db.ratings, { mealId }),
    rows(db.issues, issueFilter, { createdAt: -1 }, { _id: 0, photoUrl: 0 }),
    rows(db.deviationReports, { mealId }, { updatedAt: 1 }),
  ])
  return { meals, items, ratings, issues, deviations: groupDeviations(reports) }
}

export async function pollData(db, polls) {
  const votes = await rows(db.votes, { pollId: { $in: polls.map((poll) => poll.id) } })
  return { votes }
}

export const favouriteEntries = (records) =>
  records.flatMap((record) => record.itemIds.map((itemId) => ({ itemId, userId: record._id })))

export async function favouriteData(db, userId) {
  await ensureWeeklyMeals(db, today(), shift(today(), 7))
  const record = await db.favourites.findOne({ _id: userId })
  const favourites = record ? favouriteEntries([record]) : []
  const itemIds = { $in: favourites.map((entry) => entry.itemId) }
  const [items, meals] = await Promise.all([
    rows(db.items, { id: itemIds }),
    rows(db.meals, { date: { $gte: today() }, itemIds }),
  ])
  return { favourites, items, meals }
}

export const toggleArray = (field, value) => {
  const current = { $ifNull: ['$' + field, []] }
  const entry = { $literal: [value] }
  return [
    {
      $set: {
        [field]: {
          $cond: [
            { $in: [{ $literal: value }, current] },
            { $setDifference: [current, entry] },
            { $concatArrays: [current, entry] },
          ],
        },
      },
    },
  ]
}
