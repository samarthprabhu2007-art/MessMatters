import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { ChevronDown } from 'lucide-react'
import { api, keys } from '../../../shared/api/client'
import { Badge, Empty, Field, Heading, QueryState } from '../../../shared/components/ui'
import { dateLabel, label, money, shift, today } from '../../../shared/lib/dates'
export function Budget() {
  const [from, setFrom] = useState(today),
    [to, setTo] = useState(() => shift(today(), 6))
  const query = useQuery({
    queryKey: keys.budget(from, to),
    queryFn: () => api.budget(from, to),
    enabled: from <= to,
  })
  const rows = query.data ?? []
  return (
    <>
      <Heading
        title="Budget planner"
        sub="Estimated food cost from the planned menu and expected servings."
        action={
          <Link className="button secondary" to="/admin/menu?tab=items">
            Edit food costs
          </Link>
        }
      />
      <p className="muted">
        Planning estimates only, not actual supplier invoices. Item prices are editable in the menu
        catalogue.
      </p>
      <div className="toolbar budget-toolbar">
        <Field label="From">
          <input
            type="date"
            value={from}
            onChange={(e) => {
              if (e.target.value) setFrom(e.target.value)
            }}
          />
        </Field>
        <Field label="To">
          <input
            type="date"
            value={to}
            onChange={(e) => {
              if (e.target.value) setTo(e.target.value)
            }}
          />
        </Field>
      </div>
      {from > to ? (
        <p className="form-error" role="alert">
          The end date must be on or after the start date.
        </p>
      ) : (
        <QueryState loading={query.isPending} error={query.error} retry={query.refetch} />
      )}
      {from <= to &&
        query.data &&
        (rows.length ? (
          <div className="stack">
            <div className="metric-grid budget-metrics">
              <article className="card panel metric">
                <span>Planned cost</span>
                <strong>{money(rows.reduce((s, r) => s + r.plannedCost, 0))}</strong>
              </article>
              <article className="card panel metric">
                <span>Target budget</span>
                <strong>{money(rows.reduce((s, r) => s + r.targetBudget, 0))}</strong>
              </article>
              <article className="card panel metric">
                <span>Days over target</span>
                <strong>
                  {rows.filter((r) => r.plannedCost > r.targetBudget).length} / {rows.length}
                </strong>
              </article>
            </div>
            <div className="card panel">
              <h2>Daily breakdown</h2>
              <div className="budget-rows">
                {rows.map((row) => {
                  const over = row.plannedCost > row.targetBudget
                  return (
                    <details key={row.date}>
                      <summary>
                        <span>
                          <strong>{dateLabel(row.date, 'EEE, d MMM')}</strong>
                          <small>Target {money(row.targetBudget)}</small>
                        </span>
                        <strong>{money(row.plannedCost)}</strong>
                        <Badge tone={over ? 'negative' : 'positive'}>
                          {over ? 'Over target' : 'Within target'}
                        </Badge>
                        <ChevronDown size={17} />
                      </summary>
                      <ul className="row-list">
                        {row.perMealCost.map((m) => (
                          <li key={m.slot} className="between">
                            <span>
                              {label(m.slot)} <small>{m.servings} servings</small>
                            </span>
                            <strong>
                              {money(m.cost)}{' '}
                              <small>({money(m.cost / m.servings)} / serving)</small>
                            </strong>
                          </li>
                        ))}
                      </ul>
                    </details>
                  )
                })}
              </div>
            </div>
          </div>
        ) : (
          <Empty title="No meals planned in this range" />
        ))}
    </>
  )
}
