import test from 'node:test'
import assert from 'node:assert/strict'
import { weeklyPlan, effectiveDay } from '../src/weekly.mjs'
import { decemberMenu } from '../src/december-menu.mjs'

test('December menu covers seven days and all four meal slots', () => {
  assert.equal(decemberMenu.length, 7)
  assert.ok(
    decemberMenu.every(
      (day) =>
        day.length === 4 &&
        day.every((meal) => meal.length && meal.every((dish) => dish.costPerServing > 0)),
    ),
  )
})
test('weekly menu continues across months, selects correct weekday and preserves history', () => {
  const base = {
    _id: 'first',
    weekday: 1,
    slot: 'breakfast',
    effectiveFrom: '2026-12-01',
    itemIds: ['a'],
    servings: 2000,
  }
  const revised = { ...base, _id: 'second', effectiveFrom: '2027-01-04', itemIds: ['b'] }
  const plan = weeklyPlan([base, revised], '2026-12-27', '2027-01-11')
  assert.deepEqual(
    plan.map((m) => [m.date, m.itemIds[0]]),
    [
      ['2026-12-28', 'a'],
      ['2027-01-04', 'b'],
      ['2027-01-11', 'b'],
    ],
  )
})
test('changes after meal starts apply next week', () => {
  const input = { weekday: 1, slot: 'breakfast' }
  assert.equal(effectiveDay(input, Date.parse('2026-12-21T01:00:00Z'), '2026-12-21'), '2026-12-21')
  assert.equal(effectiveDay(input, Date.parse('2026-12-21T03:00:00Z'), '2026-12-21'), '2026-12-28')
})
