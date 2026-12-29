import { MealHistory } from '../history/MealHistory'
import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import {
  addMonths,
  endOfMonth,
  endOfWeek,
  format,
  parseISO,
  startOfMonth,
  startOfWeek,
} from 'date-fns'
import { CalendarDays, ChevronLeft, ChevronRight } from 'lucide-react'
import { Link } from 'react-router-dom'
import { api, keys } from '../../shared/api/client'
import { Badge, Empty, Heading, QueryState } from '../../shared/components/ui'
import { dateLabel, label, shift, timeLabel, today } from '../../shared/lib/dates'
import { ItemList, mealIcon } from '../meals/MealCard'
const iso = (date: Date) => format(date, 'yyyy-MM-dd')
export function FullMenu() {
  const current = today(),
    [anchor, setAnchor] = useState(current),
    [mode, setMode] = useState<'week' | 'month'>('week'),
    [selection, setSelection] = useState(current)
  const base = parseISO(anchor),
    from = iso(mode === 'week' ? startOfWeek(base, { weekStartsOn: 1 }) : startOfMonth(base)),
    to = iso(mode === 'week' ? endOfWeek(base, { weekStartsOn: 1 }) : endOfMonth(base))
  const query = useQuery({ queryKey: keys.meals(from, to), queryFn: () => api.meals(from, to) })
  const days = Array.from({ length: mode === 'week' ? 7 : Number(to.slice(-2)) }, (_, i) =>
    shift(from, i),
  )
  const selected = selection >= from && selection <= to ? selection : from
  const shown = query.data?.filter((m) => m.date === selected)
  const leading = mode === 'month' ? (parseISO(from).getDay() + 6) % 7 : 0
  function move(step: number) {
    setAnchor(mode === 'week' ? shift(anchor, step * 7) : iso(addMonths(base, step)))
  }
  return (
    <>
      <Heading
        title="Full menu"
        sub="Browse the repeating weekly menu and check any specific date."
        action={
          <div className="segmented" aria-label="Menu view">
            {(['week', 'month'] as const).map((view) => (
              <button key={view} aria-pressed={mode === view} onClick={() => setMode(view)}>
                {label(view)}
              </button>
            ))}
          </div>
        }
      />
      <div className="card calendar">
        <div className="between calendar-header">
          <button className="icon-button" aria-label={'Previous ' + mode} onClick={() => move(-1)}>
            <ChevronLeft size={20} />
          </button>
          <strong className="inline">
            <CalendarDays size={18} />
            {mode === 'week'
              ? dateLabel(from, 'd MMM') + ' – ' + dateLabel(to, 'd MMM yyyy')
              : dateLabel(from, 'MMMM yyyy')}
          </strong>
          <button className="icon-button" aria-label={'Next ' + mode} onClick={() => move(1)}>
            <ChevronRight size={20} />
          </button>
        </div>
        <div className={'calendar-days ' + mode}>
          {Array.from({ length: leading }, (_, i) => (
            <span key={'blank-' + i} aria-hidden="true" />
          ))}
          {days.map((day) => (
            <button
              key={day}
              className={(day === current ? 'today ' : '') + (selected === day ? 'selected' : '')}
              aria-label={dateLabel(day, 'EEEE, d MMMM') + (day === current ? ', today' : '')}
              aria-pressed={selected === day}
              onClick={() => setSelection(day)}
            >
              <span>{dateLabel(day, 'EEE')}</span>
              <strong>{dateLabel(day, 'd')}</strong>
              {query.data?.some((m) => m.date === day && m.isSpecialDay) && (
                <i title="Special menu" />
              )}
            </button>
          ))}
        </div>
      </div>
      <div className="section-head">
        <div>
          <h2>{dateLabel(selected, 'EEEE, d MMMM')}</h2>
        </div>
        {selected === current && <Badge tone="positive">Today</Badge>}
      </div>
      <QueryState
        loading={query.isPending}
        error={query.data ? null : query.error}
        retry={query.refetch}
      />
      {shown &&
        (shown.length ? (
          <div className="meal-grid menu-grid">
            {shown.map((meal) => {
              const Icon = mealIcon[meal.slot]
              return (
                <article className="card panel" key={meal.id}>
                  <div className="meal-head">
                    <span className={'tile ' + meal.slot}>
                      <Icon size={22} />
                    </span>
                    <div>
                      <h3>{label(meal.slot)}</h3>
                      <span className="meal-time">
                        {timeLabel(meal.startsAt)} – {timeLabel(meal.endsAt)}
                      </span>
                    </div>
                    <Link
                      className="icon-button meal-chevron"
                      to={'/meal/' + meal.id}
                      aria-label={label(meal.slot) + ' details'}
                    >
                      <ChevronRight size={18} />
                    </Link>
                  </div>
                  <ItemList meal={meal} controls />
                  {meal.isSpecialDay && (
                    <Badge tone="warning">{meal.specialDayLabel || 'Special menu'}</Badge>
                  )}
                </article>
              )
            })}
          </div>
        ) : (
          <Empty title="No menu planned for this date" />
        ))}
      <MealHistory date={selected} />
    </>
  )
}
