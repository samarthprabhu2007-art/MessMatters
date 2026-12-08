import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Download, Printer } from 'lucide-react'
import { api, keys } from '../../../shared/api/client'
import { Heading, QueryState } from '../../../shared/components/ui'
import { dateLabel, label, money, today } from '../../../shared/lib/dates'
type Report = Awaited<ReturnType<typeof api.report>>
type Cell = string | number
const csvCell = (v: Cell) => {
  const clean = typeof v === 'string' && /^\s*[=+\-@\t\r]/.test(v) ? "'" + v : String(v)
  return '"' + clean.replaceAll('"', '""') + '"'
}
function download(data: Report) {
  const rows: Cell[][] = [
    ['Section', 'Item', 'Value', 'Detail'],
    ['Overview', 'Average rating', data.dashboard.average ?? '', 'out of 5'],
    ['Overview', 'Responses', data.dashboard.responses, ''],
    ...data.dashboard.trend.map((x) => ['Daily rating', x.date, x.average, x.count]),
    ...data.slots.map((i) => ['Meal rating', i.slot, i.average, i.count]),
    ...data.items.map((i) => ['Dish rating', i.name, i.average, i.count]),
    ...data.dashboard.categories.map((i) => ['Issue category', i.name, i.count, '']),
    ...data.issues.map((i) => ['Issue', i.category, i.text, i.status]),
    ...data.deviations.map((d) => ['Confirmed deviation', d.itemName, d.servedText, d.reportCount]),
    ...data.suggestions.map((s) => ['Suggestion', s.text, s.votes, s.status]),
    ...data.favourites.map((f) => ['Favourite', f.name, f.count, '']),
    ...data.budget.map((b) => ['Daily budget', b.date, b.plannedCost, b.targetBudget]),
  ]
  const url = URL.createObjectURL(
    new Blob(['\uFEFF', rows.map((r) => r.map(csvCell).join(',')).join('\r\n')], {
      type: 'text/csv;charset=utf-8',
    }),
  )
  const link = document.createElement('a')
  link.href = url
  link.download = 'mess-report-' + data.month + '.csv'
  link.click()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}
export function Monthly() {
  const [month, setMonth] = useState(() => today().slice(0, 7))
  const query = useQuery({ queryKey: keys.report(month), queryFn: () => api.report(month) })
  const data = query.data

  return (
    <>
      <Heading
        title="Monthly meeting report"
        sub={dateLabel(month + '-01', 'MMMM yyyy') + ' · Feedback and spending summary'}
        action={
          <div className="button-row report-actions">
            <button
              className="button secondary"
              disabled={!data}
              onClick={() => data && download(data)}
            >
              <Download size={17} /> CSV
            </button>
            <button className="button primary" disabled={!data} onClick={() => window.print()}>
              <Printer size={17} /> Print report
            </button>
          </div>
        }
      />
      <div className="toolbar report-actions">
        <label className="filter-control">
          <span className="sr-only">Report month</span>
          <input
            type="month"
            value={month}
            onChange={(e) => {
              if (e.target.value) setMonth(e.target.value)
            }}
          />
        </label>
      </div>
      <QueryState loading={query.isPending} error={query.error} retry={query.refetch} />
      {data && (
        <div className="stack report-content">
          <div className="metric-grid">
            <article className="card panel metric">
              <span>Average rating</span>
              <strong>{data.dashboard.average?.toFixed(1) ?? '—'}</strong>
            </article>
            <article className="card panel metric">
              <span>Responses</span>
              <strong>{data.dashboard.responses}</strong>
            </article>
            <article className="card panel metric">
              <span>Issues</span>
              <strong>{data.issues.length}</strong>
            </article>
            <article className="card panel metric">
              <span>Confirmed deviations</span>
              <strong>{data.deviations.length}</strong>
            </article>
          </div>
          <div className="two-grid">
            <section className="card panel">
              <h2>Meal ratings</h2>
              {data.slots.length ? (
                <ul className="row-list">
                  {data.slots.map((m) => (
                    <li key={m.slot} className="between">
                      <strong>{label(m.slot)}</strong>
                      <span>
                        {m.average.toFixed(1)} / 5 · {m.count} ratings
                      </span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p>No star ratings this month.</p>
              )}
            </section>
            <section className="card panel">
              <h2>Ratings by dish</h2>
              <p>Average rating for meals that included each dish.</p>
              {data.items.length ? (
                <ul className="row-list">
                  {data.items.slice(0, 10).map((i) => (
                    <li className="between" key={i.name}>
                      <strong>{i.name}</strong>
                      <span>
                        {i.average.toFixed(1)} / 5 · {i.count}
                      </span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p>No item ratings available.</p>
              )}
            </section>
            <section className="card panel">
              <h2>Complaint categories</h2>
              {data.issues.length ? (
                <>
                  <ul className="row-list">
                    {[...data.dashboard.categories]
                      .filter((c) => c.count)
                      .sort((a, b) => b.count - a.count)
                      .map((c) => (
                        <li className="between" key={c.name}>
                          {label(c.name)}
                          <strong>{c.count}</strong>
                        </li>
                      ))}
                  </ul>
                  <details className="accessible-data">
                    <summary>Read complaints</summary>
                    <ul className="row-list">
                      {data.issues.map((i) => (
                        <li key={i.id}>{i.text}</li>
                      ))}
                    </ul>
                  </details>
                </>
              ) : (
                <p>No complaints recorded.</p>
              )}
            </section>
            <section className="card panel">
              <h2>Confirmed deviations</h2>
              {data.deviations.length ? (
                <ul className="row-list">
                  {data.deviations.map((d) => (
                    <li key={d.id}>
                      <strong>
                        {d.itemName} → {d.servedText}
                      </strong>
                      <small>{d.reportCount} independent reports</small>
                    </li>
                  ))}
                </ul>
              ) : (
                <p>No confirmed deviations.</p>
              )}
            </section>
            <section className="card panel">
              <h2>Top suggestions</h2>
              {data.suggestions.length ? (
                <ul className="row-list">
                  {data.suggestions.slice(0, 5).map((s) => (
                    <li key={s.id} className="between">
                      {s.text}
                      <strong>{s.votes} votes</strong>
                    </li>
                  ))}
                </ul>
              ) : (
                <p>No suggestions yet.</p>
              )}
            </section>
            <section className="card panel">
              <h2>Top favourites</h2>
              {data.favourites.length ? (
                <ul className="row-list">
                  {data.favourites.slice(0, 5).map((f) => (
                    <li key={f.name} className="between">
                      {f.name}
                      <strong>{f.count}</strong>
                    </li>
                  ))}
                </ul>
              ) : (
                <p>No favourites saved.</p>
              )}
            </section>
          </div>
          <section className="card panel">
            <h2>Budget summary</h2>
            {data.budget.length ? (
              <dl className="summary-list">
                <div>
                  <dt>Planned cost</dt>
                  <dd>{money(data.budget.reduce((sum, b) => sum + b.plannedCost, 0))}</dd>
                </div>
                <div>
                  <dt>Target budget</dt>
                  <dd>{money(data.budget.reduce((sum, b) => sum + b.targetBudget, 0))}</dd>
                </div>
                <div>
                  <dt>Days over target</dt>
                  <dd>
                    {data.budget.filter((b) => b.plannedCost > b.targetBudget).length} of{' '}
                    {data.budget.length}
                  </dd>
                </div>
              </dl>
            ) : (
              <p>No budget data this month.</p>
            )}
          </section>
        </div>
      )}
    </>
  )
}
