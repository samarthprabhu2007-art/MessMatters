import { createHash } from 'node:crypto'
import { slots } from '../../src/shared/api/schema.ts'
import { decemberMenu } from './december-menu.mjs'
import { at, shift, times, today } from '../../src/shared/lib/dates.ts'
import { Problem } from './http.mjs'

export const weekdayOf = (day) => new Date(day + 'T12:00:00Z').getUTCDay()
const key = (day, slot) => day + ':' + slot
const nextWeekday = (day, weekday) => shift(day, (weekday - weekdayOf(day) + 7) % 7)

export function effectiveDay(body, now = Date.now(), day = today()) {
  const next = nextWeekday(day, body.weekday)
  return Date.parse(at(next, times[body.slot][0])) <= now ? shift(next, 7) : next
}

export function weeklyPlan(versions, from, to) {
  const ordered = [...versions].sort((a, b) => b.effectiveFrom.localeCompare(a.effectiveFrom))
  const result = []
  for (let day = from, count = 0; day <= to; day = shift(day, 1), count++) {
    if (count >= 366) throw new Problem(400, 'Choose a range of at most 366 days.')
    const selected = new Set()
    for (const version of ordered) {
      if (
        version.weekday !== weekdayOf(day) ||
        version.effectiveFrom > day ||
        selected.has(version.slot)
      )
        continue
      selected.add(version.slot)
      result.push({
        date: day,
        slot: version.slot,
        itemIds: version.itemIds,
        servings: version.servings,
        isSpecialDay: false,
        weeklyVersion: version._id,
      })
    }
  }
  return result
}

export async function latestWeeklyMenu(db) {
  const versions = await db.weeklyMenus.find({}).sort({ effectiveFrom: -1 }).toArray()
  const latest = new Map()
  for (const v of versions) {
    const id = key(v.weekday, v.slot)
    if (!latest.has(id)) latest.set(id, v)
  }
  return [...latest.values()]
}

export async function saveWeeklyMenu(db, body) {
  const effectiveFrom = effectiveDay(body)
  const _id = key(body.weekday, body.slot) + ':' + effectiveFrom
  await db.weeklyMenus.updateOne({ _id }, { $set: { ...body, effectiveFrom } }, { upsert: true })
  // Already published future instances must reflect the new plan; served meals and special menus stay unchanged.
  const future = await db.meals
    .find({ date: { $gte: effectiveFrom }, slot: body.slot, isSpecialDay: false })
    .toArray()
  const matching = future.filter((m) => weekdayOf(m.date) === body.weekday)
  if (matching.length) {
    const mealId = { $in: matching.map((m) => m.id) }
    const feedback = await Promise.all(
      [db.ratings, db.issues, db.deviationReports].map((c) => c.distinct('mealId', { mealId })),
    )
    const protectedIds = new Set(feedback.flat())
    const editable = matching.filter((m) => !protectedIds.has(m.id)).map((m) => m.id)
    if (editable.length)
      await db.meals.updateMany(
        { id: { $in: editable } },
        { $set: { itemIds: body.itemIds, servings: body.servings, weeklyVersion: _id } },
      )
  }
}

export async function ensureWeeklyMeals(db, from, to) {
  const versions = await db.weeklyMenus.find({ effectiveFrom: { $lte: to } }).toArray()
  const planned = weeklyPlan(versions, from, to)
  if (!planned.length) return
  const existing = await db.meals
    .find({ date: { $gte: from, $lte: to } })
    .project({ date: 1, slot: 1 })
    .toArray()
  const occupied = new Set(existing.map((m) => key(m.date, m.slot)))
  const missing = planned.filter((m) => !occupied.has(key(m.date, m.slot)))
  if (!missing.length) return
  try {
    await db.meals.bulkWrite(
      missing.map((m) => ({
        updateOne: {
          filter: { date: m.date, slot: m.slot },
          update: { $setOnInsert: { ...m, id: 'weekly-' + m.date + '-' + m.slot } },
          upsert: true,
        },
      })),
      { ordered: false },
    )
  } catch (error) {
    // Concurrent reads can race on the unique date/slot index; both produce the same meal.
    if (!error.writeErrors?.length || error.writeErrors.some((e) => e.code !== 11000)) throw error
  }
}

// Idempotent initial import: do not overwrite existing menu revisions or catalogue prices.
export async function seedDecemberMenu(db) {
  const effectiveFrom = '2026-12-01'
  const [items, existing] = await Promise.all([
    db.items.find({}).toArray(),
    db.weeklyMenus.find({}).toArray(),
  ])
  const occupied = new Set(existing.map((v) => key(v.weekday, v.slot)))
  const byName = new Map(items.map((item) => [item.name.toLowerCase(), item.id]))
  const newItems = new Map()
  const templates = []
  for (const [index, meals] of decemberMenu.entries()) {
    const weekday = (index + 1) % 7
    for (const [slotIndex, dishes] of meals.entries()) {
      const slot = slots[slotIndex]
      if (occupied.has(key(weekday, slot))) continue
      const itemIds = dishes.map((dish) => {
        const name = dish.name.toLowerCase()
        let id = byName.get(name)
        if (!id) {
          id = 'menu-' + createHash('sha256').update(name).digest('hex').slice(0, 24)
          newItems.set(id, { id, ...dish })
          byName.set(name, id)
        }
        return id
      })
      const _id = key(weekday, slot) + ':' + effectiveFrom
      templates.push({ _id, weekday, slot, itemIds, servings: 2000, effectiveFrom })
    }
  }
  if (newItems.size)
    await db.items.bulkWrite(
      [...newItems.values()].map((item) => ({
        updateOne: { filter: { id: item.id }, update: { $setOnInsert: item }, upsert: true },
      })),
    )
  if (templates.length)
    await db.weeklyMenus.bulkWrite(
      templates.map(({ _id, ...template }) => ({
        updateOne: { filter: { _id }, update: { $setOnInsert: template }, upsert: true },
      })),
    )
}
