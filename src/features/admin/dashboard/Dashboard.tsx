import { useMemo, useState } from 'react'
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
import { dateLabel, label } from '../../../shared/lib/dates'
import { simulatePilot, simulationFrom, simulationTo } from './simulation'
type DashboardData = Awaited<ReturnType<typeof api.dashboard>>
function SimulatedStudentRatings({ pilot }: { pilot: ReturnType<typeof simulatePilot> }) {
  const [studentId, setStudentId] = useState(pilot.students[0].id)
  const student = pilot.students.find((entry) => entry.id === studentId)!
  const meals = new Map(pilot.db.meals.map((meal) => [meal.id, meal]))
  const items = new Map(pilot.db.items.map((item) => [item.id, item.name]))
  const ratings = pilot.db.ratings.filter((rating) => rating.userId === studentId).reverse()
  return (
    <section className="card panel">
      <h2>Simulated student ratings</h2>
      <p>Fictional test identities and generated meal ratings.</p>
      <label className="filter-control">
        <span>Student </span>
        <select value={studentId} onChange={(event) => setStudentId(event.target.value)}>
          {pilot.students.map((entry) => (
            <option key={entry.id} value={entry.id}>
              {entry.name}
            </option>
          ))}
        </select>
      </label>
      <p>
        <strong>{student.name}</strong> · {student.email} · {student.activity} · {ratings.length}{' '}
        ratings
      </p>
      <details>
        <summary>View simulated meal ratings</summary>
        <ul className="row-list">
          {ratings.map((rating) => {
            const meal = meals.get(rating.mealId)!
            return (
              <li key={rating.id} className="between">
                <span>
                  <strong>
                    {dateLabel(meal.date)} · {label(meal.slot)}
                  </strong>
                  <small>
                    {meal.itemIds
                      .map((id) => items.get(id))
                      .filter(Boolean)
                      .join(', ')}
                  </small>
                </span>
                <strong>{rating.stars} / 5</strong>
              </li>
            )
          })}
        </ul>
      </details>
    </section>
  )
}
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
  const [simulated, setSimulated] = useState(false)
  const query = useQuery({
    queryKey: keys.dashboard(range),
    queryFn: () => api.dashboard(range),
    enabled: !simulated,
  })
  const sample = useQuery({
    queryKey: keys.adminMeals(simulationFrom, simulationTo),
    queryFn: () => api.adminMeals(simulationFrom, simulationTo),
    enabled: simulated,
  })
  const pilot = useMemo(() => (sample.data ? simulatePilot(sample.data) : undefined), [sample.data])
  const weekly = useQuery({ queryKey: keys.weeklyMenu, queryFn: api.weeklyMenu })
  const templates = weekly.data ?? []
  const expectedDiners = templates.length
    ? Math.round(templates.reduce((sum, meal) => sum + meal.servings, 0) / templates.length)
    : null
  const data = simulated ? pilot?.dashboard : query.data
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
        title={simulated ? 'Simulated pilot dashboard' : 'Mess dashboard'}
        sub={
          simulated
            ? 'Synthetic demonstration only — not actual student submissions.'
            : 'Review meal feedback, menu changes and issues across the hostel mess.'
        }
        action={
          simulated ? (
            <button className="button secondary" onClick={() => setSimulated(false)}>
              Return to live data
            </button>
          ) : (
            <label className="filter-control">
              <span className="sr-only">Dashboard date range</span>
              <select value={range} onChange={(e) => setRange(Number(e.target.value))}>
                <option value={7}>Last 7 days</option>
                <option value={14}>Last 14 days</option>
                <option value={30}>Last 30 days</option>
                <option value={60}>Last 60 days</option>
              </select>
            </label>
          )
        }
      />
      {simulated ? (
        <div className="card panel stack" role="status">
          <h2>Simulation • 14–29 December 2026</h2>
          <p>
            32 fictional students: 20 highly active, 5 moderately active and 7 occasional. Generated
            from the published meal schedule for software demonstration. No genuine submissions,
            accounts or announcements are modified.
          </p>
          {sample.data && !sample.data.length && (
            <p>No published meals are available for this period.</p>
          )}
        </div>
      ) : (
        <div className="card panel between">
          <div>
            <h2>Test with sample data</h2>
            <p>Explore the dashboard using a separate synthetic pilot dataset.</p>
          </div>
          <button className="button secondary" onClick={() => setSimulated(true)}>
            Open simulation
          </button>
        </div>
      )}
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
      {simulated ? (
        <QueryState loading={sample.isPending} error={sample.error} retry={sample.refetch} />
      ) : (
        <QueryState loading={query.isPending} error={query.error} retry={query.refetch} />
      )}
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
                {title === 'Menu deviations' && <small>{data.confirmedDeviations} confirmed</small>}
              </article>
            ))}
          </div>
          <div className="dashboard-charts">
            <section className="card panel">
              <h2>Ratings over time</h2>
              <p>
                {simulated
                  ? 'Daily average from synthetic star ratings.'
                  : 'Daily average from submitted star ratings.'}
              </p>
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
          {simulated && pilot && <SimulatedStudentRatings pilot={pilot} />}
          {simulated && pilot && (
            <section className="card panel">
              <h2>Simulated feedback examples</h2>
              <ul className="row-list">
                {pilot.feedbackExamples.map((issue) => (
                  <li key={issue.id}>
                    <strong>{issue.text}</strong>
                    <small>
                      Simulation ·{' '}
                      {dateLabel(pilot.db.meals.find((m) => m.id === issue.mealId)!.date)} ·{' '}
                      {label(pilot.db.meals.find((m) => m.id === issue.mealId)!.slot)}
                    </small>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
      )}
    </>
  )
}
