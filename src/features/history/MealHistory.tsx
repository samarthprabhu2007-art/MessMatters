import { useState } from 'react'
import { Star } from 'lucide-react'
import type { Slot } from '../../shared/api/schema'
import { Badge } from '../../shared/components/ui'
import { dateLabel, label } from '../../shared/lib/dates'
import { historyDays, historyMeals, summarize } from './historyData'
import './MealHistory.css'

const totals = summarize(historyMeals)
const reviews = historyMeals.filter((meal) => meal.feedback)
const latest = historyDays[historyDays.length - 1]

function HistoryMeal({ meal }: { meal: (typeof historyMeals)[number] }) {
  return (
    <article className="history-meal">
      <div className="between">
        <h3>{label(meal.slot)}</h3>
        <span className="avg">
          <Star aria-hidden="true" size={14} fill="currentColor" /> {meal.average.toFixed(1)} / 5
        </span>
      </div>
      <p>{meal.dishes}</p>
      {meal.feedback && <blockquote>“{meal.feedback}”</blockquote>}
      <details>
        <summary>{meal.count} ratings · View breakdown</summary>
        <div className="bar-list">
          {[5, 4, 3, 2, 1].map((stars) => (
            <div key={stars}>
              <span>{stars} ★</span>
              <progress
                aria-label={label(meal.slot) + ' · ' + stars + ' stars'}
                max={meal.count}
                value={meal.counts[stars - 1]}
              />
              <strong>{meal.counts[stars - 1]}</strong>
            </div>
          ))}
        </div>
      </details>
    </article>
  )
}

// A date or slot pins the history to the current menu or meal details.
// This component never writes to the API or the live ratings cache.
export function MealHistory({ date, slot }: { date?: string; slot?: Slot }) {
  const [selected, setSelected] = useState(latest.date)
  const day = historyDays.find((d) => d.date === (date ?? selected))
  if (!day) return null
  const meals = day.meals.filter((m) => !slot || m.slot === slot)
  if (!meals.length) return null
  const stats = date ? summarize(meals) : totals
  return (
    <section className="card panel meal-history" aria-label="Meal history">
      <div className="between history-heading">
        <h2>Meal history</h2>
        <Badge>Sample data</Badge>
      </div>
      <p>
        {date ? dateLabel(date, 'd MMM yyyy') : '16–29 Dec 2026'} · {stats.average.toFixed(2)} / 5 ·{' '}
        {stats.count} ratings
        {!date && <> · 32 profiles · {reviews.length} reviews</>}
      </p>
      {!date && (
        <div className="history-days" role="group" aria-label="Daily ratings for December 2026">
          {historyDays.map((d) => (
            <button
              type="button"
              key={d.date}
              aria-pressed={d.date === day.date}
              aria-label={
                dateLabel(d.date, 'd MMMM') +
                ', ' +
                d.average.toFixed(1) +
                ' out of 5, ' +
                d.count +
                ' ratings'
              }
              onClick={() => setSelected(d.date)}
            >
              <span>{d.average.toFixed(1)}</span>
              <span className="history-bar" aria-hidden="true">
                <i style={{ height: d.average * 20 + '%' }} />
              </span>
              <strong>{dateLabel(d.date, 'd MMM')}</strong>
            </button>
          ))}
        </div>
      )}
      <div aria-live="polite" aria-atomic="true">
        {!date && (
          <div className="between history-date">
            <strong>{dateLabel(day.date, 'EEEE, d MMMM')}</strong>
            <span>
              {day.average.toFixed(1)} / 5 · {day.count} ratings
            </span>
          </div>
        )}
        <div className={slot ? 'stack' : 'two-grid'}>
          {meals.map((meal) => (
            <HistoryMeal key={meal.date + meal.slot} meal={meal} />
          ))}
        </div>
      </div>
      {!date && (
        <details className="history-reviews">
          <summary>All {reviews.length} reviews</summary>
          <ul className="row-list">
            {reviews
              .slice()
              .reverse()
              .map((meal) => (
                <li key={meal.date + meal.slot}>
                  <small>
                    {dateLabel(meal.date)} · {label(meal.slot)}
                  </small>
                  {meal.feedback}
                </li>
              ))}
          </ul>
        </details>
      )}
      <footer className="history-note">Historical data generated for testing purposes.</footer>
    </section>
  )
}
