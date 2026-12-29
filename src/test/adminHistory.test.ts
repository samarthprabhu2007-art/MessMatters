import { expect, it } from 'vitest'
import { issueRows, samplesInRange, withHistory } from '../features/history/adminHistory'
import { categories } from '../shared/api/schema'

const empty = {
  average: null,
  responses: 0,
  issues: 0,
  deviations: 0,
  confirmedDeviations: 0,
  categories: categories.map((name) => ({ name, count: 0 })),
  trend: [],
  best: [],
  worst: [],
}

it('shows the same reports in the issue list, totals and categories', () => {
  const samples = samplesInRange('2026-12-16', '2026-12-29')
  const dashboard = withHistory(empty, [], samples)
  const rows = issueRows([])
  expect(dashboard).toMatchObject({ responses: 374, average: 3.1, issues: 15 })
  expect(dashboard.trend).toHaveLength(14)
  expect(dashboard.best).toHaveLength(5)
  expect(dashboard.worst).toHaveLength(5)
  expect(rows).toHaveLength(15)
  expect(rows.every((r) => r.sample)).toBe(true)
  expect(rows.filter((r) => r.status === 'open')).toHaveLength(2)
  for (const c of dashboard.categories)
    expect(c.count).toBe(rows.filter((i) => i.category === c.name).length)
  const live = { ...rows[0], id: 'live', sample: false, createdAt: '2026-12-30T00:00:00Z' }
  expect(issueRows([live])).toEqual([live, ...rows])
  expect(withHistory(empty, [], samplesInRange('2027-01-01', '2027-01-14'))).toBe(empty)
})

it('includes each date once and counts each star once when sample and live meals overlap', () => {
  const samples = samplesInRange('2026-12-29', '2026-12-29')
  const live = {
    ...empty,
    responses: 3,
    issues: 1,
    categories: empty.categories.map((c) => ({ ...c, count: Number(c.name === 'taste') })),
    average: 5,
    trend: [{ date: '2026-12-29', average: 5, count: 2 }],
  }
  const meal = {
    id: 'live-id',
    date: '2026-12-29',
    slot: 'dinner' as const,
    items: [],
    distribution: [0, 0, 0, 0, 2],
  }
  const result = withHistory(live, [meal], samples)
  expect(result.responses).toBe(30)
  expect(result.issues).toBe(3)
  expect(result.trend).toHaveLength(1)
  expect(result.trend[0].count).toBe(29)
  expect(result.best).toHaveLength(4)
  expect(result.best.find((m) => m.id === 'live-id')).toMatchObject({ average: 4, count: 9 })
  expect(meal.distribution).toEqual([0, 0, 0, 0, 2])
  expect(live.issues).toBe(1)
})
