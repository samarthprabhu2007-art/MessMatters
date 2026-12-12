import assert from 'node:assert/strict'
import test from 'node:test'
import { dateRange, groupDeviations, validDay } from '../src/data.mjs'
import { deviationView } from '../../src/shared/api/views.ts'
import { ratingWindow } from '../../src/shared/lib/dates.ts'

test('calendar validation rejects nonexistent dates and reversed ranges', () => {
  assert.equal(validDay('2028-02-29'), '2028-02-29')
  for (const day of ['2026-02-29', '2026-04-31', '2026-13-01', 'garbage']) {
    assert.throws(() => validDay(day), { status: 400 })
  }
  assert.throws(() => dateRange(new URL('https://test/meals?from=2026-12-03&to=2026-12-01')), {
    status: 400,
  })
})

test('equivalent deviations count distinct students and use the configured threshold', () => {
  const base = { mealId: 'meal', plannedItemId: 'item', servedText: 'Dal Fry' }
  const groups = groupDeviations([
    { ...base, userId: 'student1' },
    { ...base, userId: 'student2', servedText: 'dal fry' },
    { ...base, userId: 'student2', servedText: 'dal fry' },
    { ...base, userId: 'student3', servedText: 'Paneer' },
  ])
  assert.equal(groups.length, 2)
  assert.equal(deviationView(groups[0]).confirmed, false)
  const view = deviationView(groups[0], 2)
  assert.equal(view.reportCount, 2)
  assert.equal(view.confirmed, true)
  assert.ok(!('reporters' in view))
})

test('India Standard Time midnight ends the rating window', () => {
  const day = '2026-12-12'
  const startsAt = '2026-12-12T19:30:00+05:30'
  assert.equal(ratingWindow(day, startsAt, Date.parse('2026-12-12T13:59:59Z')), 'upcoming')
  assert.equal(ratingWindow(day, startsAt, Date.parse('2026-12-12T14:00:00Z')), 'open')
  assert.equal(ratingWindow(day, startsAt, Date.parse('2026-12-12T18:30:00Z')), 'closed')
})
