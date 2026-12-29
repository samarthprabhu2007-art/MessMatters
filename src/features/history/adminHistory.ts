import type { api } from '../../shared/api/client'
import type { Meal } from '../../shared/api/schema'
import { historyMeals, summarize } from './historyData'

type Dashboard = Awaited<ReturnType<typeof api.dashboard>>
type Report = Awaited<ReturnType<typeof api.adminIssues>>[number] & { sample?: boolean }
type RatedMeal = Pick<Meal, 'date' | 'slot' | 'items' | 'id' | 'distribution'>
const sampleId = (meal: Pick<Meal, 'date' | 'slot'>) => 'sample-' + meal.date + '-' + meal.slot

export const sampleIssues: Report[] = historyMeals.flatMap((m) =>
  m.report
    ? [
        {
          ...m.report,
          id: sampleId(m),
          meal: { date: m.date, slot: m.slot },
          sample: true,
        },
      ]
    : [],
)

export function issueRows(live: Report[], includeSamples: boolean) {
  return includeSamples
    ? [...live, ...sampleIssues].sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt))
    : live
}

export const samplesInRange = (from: string, to: string) =>
  historyMeals.filter((m) => m.date >= from && m.date <= to)

// Combine star counts before rounding. A reaction without a star still counts as a response.
export function withHistory(
  live: Dashboard,
  meals: RatedMeal[],
  samples: typeof historyMeals,
): Dashboard {
  if (!samples.length) return live
  const scores = new Map<
    string,
    { id: string; date: string; slot: Meal['slot']; name: string; counts: number[] }
  >()
  for (const m of meals) {
    scores.set(m.date + m.slot, {
      id: m.id,
      date: m.date,
      slot: m.slot,
      name: m.items[0]?.name ?? m.slot,
      counts: [...m.distribution],
    })
  }
  for (const m of samples) {
    const key = m.date + m.slot
    const existing = scores.get(key)
    if (existing) {
      existing.counts = m.counts.map((n, i) => n + (existing.counts[i] ?? 0))
    } else {
      scores.set(key, {
        id: sampleId(m),
        date: m.date,
        slot: m.slot,
        name: m.dishes.split(' · ')[0],
        counts: m.counts,
      })
    }
  }
  const all = [...scores.values()]
  const rounded = (rows: { counts: number[] }[]) => {
    const { count, average } = summarize(rows)
    return { count, average: Math.round(average * 10) / 10 }
  }
  const ranked = all
    .map(({ id, date, slot, name, counts }) => ({ id, date, slot, name, ...rounded([{ counts }]) }))
    .filter((m) => m.count > 0)
    .sort((a, b) => b.average - a.average || b.count - a.count)
  const trend = [...new Set(all.map((m) => m.date))]
    .sort()
    .map((date) => ({ date, ...rounded(all.filter((m) => m.date === date)) }))
    .filter((d) => d.count > 0)
  const reports = samples.flatMap((m) => (m.report ? [m.report] : []))
  return {
    ...live,
    average: rounded(all).average,
    responses: live.responses + summarize(samples).count,
    issues: live.issues + reports.length,
    categories: live.categories.map((c) => ({
      ...c,
      count: c.count + reports.filter((i) => i.category === c.name).length,
    })),
    trend,
    best: ranked.slice(0, 5),
    worst: ranked.slice(-5).reverse(),
  }
}
