import { describe, expect, it } from 'vitest'
import { simulatePilot } from '../features/admin/dashboard/simulation'
import { at, times } from '../shared/lib/dates'
import { slots, type Meal } from '../shared/api/schema'

describe('synthetic pilot', () => {
  it('is deterministic, isolated, and generates unique meal/student ratings', () => {
    const meals: Meal[] = Array.from({ length: 16 }, (_, i) => {
      const date = '2026-12-' + (14 + i)
      return slots.map((slot) => ({
        id: date + '-' + slot,
        date,
        slot,
        itemIds: ['chapati'],
        isSpecialDay: false,
        servings: 150,
        items: [
          { id: 'chapati', name: 'Chapati', category: 'Bread', isVeg: true, costPerServing: 6 },
        ],
        startsAt: at(date, times[slot][0]),
        endsAt: at(date, times[slot][1]),
        average: null,
        ratingsCount: 0,
        deviationCount: 0,
        myRating: null,
        distribution: [0, 0, 0, 0, 0],
        deviations: [],
        issues: [],
      }))
    }).flat()
    const original = JSON.stringify(meals)
    const result = simulatePilot(meals)
    expect(simulatePilot(meals)).toEqual(result)
    expect(JSON.stringify(meals)).toBe(original)
    expect(result.participants).toBe(32)
    expect(new Set(result.students.map((student) => student.name)).size).toBe(32)
    expect(new Set(result.feedbackExamples.map((issue) => issue.text)).size).toBe(
      result.feedbackExamples.length,
    )
    expect(result.feedbackExamples.length).toBeGreaterThan(5)
    expect(new Set(result.students.map((student) => student.email)).size).toBe(32)
    expect(result.students.every((student) => student.email.startsWith('messmatters.demo'))).toBe(
      true,
    )
    expect(
      result.db.ratings.every((rating) =>
        result.students.some((student) => student.id === rating.userId),
      ),
    ).toBe(true)
    expect(result.dashboard.trend).toHaveLength(16)
    expect(result.db.ratings.every((r) => r.userId.startsWith('simulation-student-'))).toBe(true)
    expect(new Set(result.db.ratings.map((r) => r.id)).size).toBe(result.db.ratings.length)
    expect(result.db.announcements).toEqual([])
    expect(result.dashboard.responses).toBeGreaterThan(500)
    expect(result.dashboard.confirmedDeviations).toBeGreaterThan(0)
  })
})
