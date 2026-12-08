import { describe, expect, it } from 'vitest'
import { at, confirmed, mealCost, ratingWindow } from '../shared/lib/dates'
import { addOperation, type Queued } from '../shared/api/offline'
describe('hostel dining rules', () => {
  it('opens ratings at meal start and closes at midnight IST', () => {
    const date = '2026-11-24',
      start = at(date, '12:30')
    expect(ratingWindow(date, start, Date.parse(start) - 1)).toBe('upcoming')
    expect(ratingWindow(date, start, Date.parse(start))).toBe('open')
    expect(ratingWindow(date, start, Date.parse(at(date, '23:59')))).toBe('open')
    expect(ratingWindow(date, start, Date.parse(at('2026-11-25', '00:00')))).toBe('closed')
  })
  it('counts independent reporters', () => {
    expect(confirmed(['a', 'a', 'b'])).toBe(false)
    expect(confirmed(['a', 'b', 'c'])).toBe(true)
    expect(confirmed(['a', 'b'], 2)).toBe(true)
  })
  it('multiplies item costs by servings', () =>
    expect(mealCost([{ costPerServing: 10 }, { costPerServing: 18 }], 150)).toBe(4200))
  it('retains the latest offline change per meal and account', () => {
    const one: Queued = {
      kind: 'rating',
      mealId: 'lunch',
      body: { stars: 3, liked: null },
      userId: 'student',
      id: 'first',
    }
    const two: Queued = { ...one, id: 'second', body: { stars: 5, liked: true } }
    const other: Queued = { ...one, id: 'other', userId: 'another' }
    expect(addOperation([one, other], two)).toEqual([other, two])
  })
})
