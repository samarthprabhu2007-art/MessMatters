import { samplesInRange, withHistory } from '../../history/adminHistory'
import { MealHistory } from '../../history/MealHistory'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import {
  Activity,
  ArrowDownRight,
  ArrowUpRight,
  Flag,
  MessageSquareWarning,
  Star,
} from 'lucide-react'
import { api, keys } from '../../../shared/api/client'
import { Empty, Heading, QueryState } from '../../../shared/components/ui'
import { dateLabel, label, shift, today } from '../../../shared/lib/dates'
type DashboardData = Awaited<ReturnType<typeof api.dashboard>>
function Ranking({
  title,
  meals,
  best,
}: {
  title: string
  meals: DashboardData['best']
  best?: boolean
}) {
  const Icon = best ? ArrowUpRight : ArrowDownRight
  return (
    <div className="card panel">
      <h2 className="inline">
        <Icon size={19} /> {title}
      </h2>
      {meals.length ? (
        <ul className="row-list">
          {meals.map((m) => (
            <li key={m.id} className="between">
              <span>
                <strong>{m.name}</strong>
                <small>
                  {label(m.slot)} · {dateLabel(m.date)}
                </small>
              </span>
              <span className="avg">
                <Star size={14} fill="currentColor" /> {m.average.toFixed(1)}
              </span>
            </li>
          ))}
        </ul>
      ) : (
        <p>No ratings in this range.</p>
      )}
    </div>
  )
}
export function Dashboard() {
  const [range, setRange] = useState(14)
  const [includeSamples, setIncludeSamples] = useState(true)
  const to = today()
  const from = shift(to, 1 - range)
  const samples = includeSamples ? samplesInRange(from, to) : []
  const query = useQuery({
    queryKey: [...keys.dashboard(range), to, includeSamples],
    queryFn: async () => {
      const live = await api.dashboard(range)
      if (!samples.length) return live
      const meals = live.trend.length ? await api.adminMeals(from, to) : []
      return withHistory(live, meals, samples)
    },
  })
  const weekly = useQuery({ queryKey: keys.weeklyMenu, queryFn: api.weeklyMenu })
  const templates = weekly.data ?? []
  const expectedDiners = templates.length
    ? Math.round(templates.reduce((sum, meal) => sum + meal.servings, 0) / templates.length)
    : null
  const data = query.data
  const metrics = data
    ? ([
        [
          Star,
          'Average rating',
          data.average === null ? '—' : data.average.toFixed(1) + ' / 5',
          'peach',
        ],
        [Activity, 'Meal responses', data.responses, 'mint'],
        [MessageSquareWarning, 'Reported issues', data.issues, 'rose'],
        [Flag, 'Menu deviations', data.deviations, 'blue'],
      ] as const)
    : []
  return (
    <>
      <Heading
        title="Mess dashboard"
        sub="Review meal feedback, menu changes and issues across the hostel mess."
        action={
          <div className="toolbar">
            <select
              className="filter-control"
              aria-label="Dashboard data source"
              value={includeSamples ? 'all' : 'live'}
              onChange={(e) => setIncludeSamples(e.target.value === 'all')}
            >
              <option value="all">Live + sample data</option>
              <option value="live">Live only</option>
            </select>
            <label className="filter-control">
              <span className="sr-only">Dashboard date range</span>
              <select value={range} onChange={(e) => setRange(Number(e.target.value))}>
                <option value={7}>Last 7 days</option>
                <option value={14}>Last 14 days</option>
                <option value={30}>Last 30 days</option>
                <option value={60}>Last 60 days</option>
              </select>
            </label>
          </div>
        }
      />
      {expectedDiners !== null && (
        <div className="card panel between">
          <div>
            <h2>Expected diners per meal</h2>
            <strong>{expectedDiners.toLocaleString('en-IN')}</strong>
            <p>Estimated average from the weekly meal plan.</p>
          </div>
          <Link className="button secondary" to="/admin/menu">
            Edit servings
          </Link>
        </div>
      )}
      <QueryState loading={query.isPending} error={query.error} retry={query.refetch} />
      {data && (
        <div className="stack">
          <div className="metric-grid">
            {metrics.map(([Icon, title, value, tone]) => (
              <article className="card panel metric" key={title}>
                <span className={'tile ' + tone}>
                  <Icon size={20} />
                </span>
                <span>{title}</span>
                <strong>{value}</strong>
                {samples.length > 0 && title === 'Reported issues' && (
                  <small>{samples.filter((m) => m.report).length} sample reports</small>
                )}
                {samples.length > 0 && title === 'Meal responses' && (
                  <small>{samples.reduce((n, m) => n + m.count, 0)} sample ratings</small>
                )}
                {samples.length > 0 && title === 'Average rating' && (
                  <small>Includes sample data</small>
                )}
                {title === 'Menu deviations' && <small>{data.confirmedDeviations} confirmed</small>}
              </article>
            ))}
          </div>
          <div className="dashboard-charts">
            <section className="card panel">
              <h2>Ratings over time</h2>
              <p>Daily average of star ratings.</p>
              {data.trend.length ? (
                <>
                  <div className="chart" aria-hidden="true">
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart
                        data={data.trend}
                        margin={{ top: 13, right: 16, bottom: 0, left: -22 }}
                      >
                        <defs>
                          <linearGradient id="rating-fill" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="0%" stopColor="#489977" stopOpacity={0.32} />
                            <stop offset="100%" stopColor="#489977" stopOpacity={0} />
                          </linearGradient>
                        </defs>
                        <CartesianGrid stroke="var(--line)" vertical={false} />
                        <XAxis
                          dataKey="date"
                          tickFormatter={(d) => dateLabel(String(d), 'd MMM')}
                          tick={{ fill: 'var(--muted)', fontSize: 11 }}
                          tickLine={false}
                          axisLine={false}
                          minTickGap={24}
                        />
                        <YAxis
                          domain={[0, 5]}
                          tick={{ fill: 'var(--muted)', fontSize: 11 }}
                          tickLine={false}
                          axisLine={false}
                        />
                        <Tooltip
                          labelFormatter={(d) => dateLabel(String(d))}
                          contentStyle={{
                            background: 'var(--card)',
                            borderColor: 'var(--line)',
                            color: 'var(--ink)',
                          }}
                        />
                        <Area
                          type="monotone"
                          dataKey="average"
                          name="Average rating"
                          stroke="#439672"
                          strokeWidth={2.5}
                          fill="url(#rating-fill)"
                          isAnimationActive={false}
                        />
                      </AreaChart>
                    </ResponsiveContainer>
                  </div>
                  <details className="accessible-data">
                    <summary>View ratings data</summary>
                    <ul className="row-list">
                      {data.trend.map((entry) => (
                        <li key={entry.date}>
                          {dateLabel(entry.date)} · {entry.average.toFixed(1)} / 5 · {entry.count}{' '}
                          ratings
                        </li>
                      ))}
                    </ul>
                  </details>
                </>
              ) : (
                <Empty title="No ratings in this range" />
              )}
            </section>
            <section className="card panel">
              <h2>Issues by category</h2>
              <p>{data.issues} issues in this period</p>
              <div className="bar-list categories">
                {data.categories.map((c) => (
                  <div key={c.name}>
                    <span>{label(c.name)}</span>
                    <progress
                      aria-label={label(c.name)}
                      value={c.count}
                      max={Math.max(1, ...data.categories.map((x) => x.count))}
                    />
                    <strong>{c.count}</strong>
                  </div>
                ))}
              </div>
            </section>
          </div>
          <div className="two-grid">
            <Ranking title="Highest-rated meals" meals={data.best} best />
            <Ranking title="Lowest-rated meals" meals={data.worst} />
          </div>
        </div>
      )}
      {includeSamples && <MealHistory />}
    </>
  )
}
