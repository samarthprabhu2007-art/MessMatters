import { MealHistory } from '../history/MealHistory'
import {
  ArrowRight,
  CalendarDays,
  Flag,
  Lightbulb,
  Megaphone,
  Sparkles,
  Utensils,
} from 'lucide-react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect } from 'react'
import { endOfWeek, format, parseISO, startOfWeek } from 'date-fns'
import { Link } from 'react-router-dom'
import type { Meal } from '../../shared/api/schema'
import { api, keys } from '../../shared/api/client'
import { Empty, Heading, QueryState } from '../../shared/components/ui'
import { dateLabel, today } from '../../shared/lib/dates'
import { useSession } from '../auth/session'
import { AnnouncementCard, useAnnouncements } from '../announcements/Announcements'
import { PollCard, usePolls } from '../polls/Polls'
import { MealCard } from './MealCard'
export function Today() {
  const day = today(),
    user = useSession().data
  const meals = useQuery({ queryKey: keys.meals(day, day), queryFn: () => api.meals(day, day) })
  const client = useQueryClient()
  useEffect(() => {
    if (!navigator.onLine) return
    const from = format(startOfWeek(parseISO(day), { weekStartsOn: 1 }), 'yyyy-MM-dd')
    const to = format(endOfWeek(parseISO(day), { weekStartsOn: 1 }), 'yyyy-MM-dd')
    void client.prefetchQuery({
      queryKey: keys.meals(from, to),
      queryFn: () => api.meals(from, to),
    })
  }, [client, day])
  const announcements = useAnnouncements(),
    polls = usePolls()
  const closure = announcements.data?.find((a) => a.type === 'closure')
  const special = announcements.data?.find((a) => a.type === 'special_menu')
  const featured = special ?? announcements.data?.find((a) => a.type === 'general')
  return (
    <>
      <Heading
        title={'Hi, ' + (user?.name.split(' ')[0] ?? 'there') + ' 👋'}
        sub="Your feedback helps shape next month’s menu."
        action={
          <div className="date-chip">
            <CalendarDays size={17} />
            {dateLabel(day, 'EEEE, d MMMM')}
          </div>
        }
      />
      {closure && (
        <Link className="closure-banner" to="/announcements">
          <span className="tile rose">
            <Megaphone size={20} />
          </span>
          <div>
            <h2>{closure.title}</h2>
            <p>{closure.body}</p>
          </div>
          <ArrowRight size={18} />
        </Link>
      )}
      <section className="hero">
        <div className="hero-copy">
          <span className="hero-kicker">
            <span /> RVCE HOSTEL MESS
          </span>
          <h2>Today’s Menu</h2>
          <p>See what’s being served and rate your meals.</p>
          <Link className="button hero-button" to="/menu">
            View full menu <ArrowRight size={17} />
          </Link>
        </div>
        <div className="hero-art" aria-hidden="true">
          <span className="art-orbit orbit-1" />
          <span className="art-orbit orbit-2" />
          <span className="art-orbit orbit-3" />
          <span className="art-star art-star-one">
            <Sparkles size={24} />
          </span>
          <span className="art-star art-star-two">
            <Sparkles size={16} />
          </span>
          <div className="art-plate">
            <div className="plate-middle">
              <Utensils size={54} strokeWidth={1.25} />
            </div>
          </div>
          <span className="art-seed art-seed-one" />
          <span className="art-seed art-seed-two" />
        </div>
      </section>
      {special && (
        <Link to="/announcements" className="mobile-special card">
          <span className="tile peach">
            <Sparkles size={19} />
          </span>
          <span>
            <strong>{special.title}</strong>
            <small>View special menu announcement</small>
          </span>
          <ArrowRight size={17} />
        </Link>
      )}
      <div className="today-grid">
        <section aria-labelledby="meals-title">
          <div className="section-head">
            <div>
              <h2 id="meals-title">Meals today</h2>
            </div>
            <div className="veg-key">
              <i /> Vegetarian
            </div>
          </div>
          <QueryState
            loading={meals.isPending}
            error={meals.data ? null : meals.error}
            retry={meals.refetch}
          />
          {meals.data &&
            (meals.data.length ? (
              <div className="meal-grid">
                {meals.data.map((meal) => (
                  <MealCard key={meal.id} meal={meal} />
                ))}
              </div>
            ) : (
              <Empty title="No meals on the menu today" />
            ))}
        </section>
        <aside className="today-aside" aria-label="Mess updates">
          <div className="section-head">
            <div>
              <h2>Mess updates</h2>
              <p>Announcements and polls</p>
            </div>
          </div>
          <QueryState
            loading={announcements.isPending}
            error={announcements.error}
            retry={announcements.refetch}
          />
          {featured ? (
            <AnnouncementCard announcement={featured} compact />
          ) : (
            announcements.data && !closure && <Empty title="No active announcements" />
          )}
          <QueryState loading={polls.isPending} error={polls.error} retry={polls.refetch} />
          {polls.data?.map((poll) => (
            <PollCard key={poll.id} poll={poll} />
          ))}
          <Link className="card quick-link" to="/suggestions">
            <span className="tile mint">
              <Lightbulb size={20} />
            </span>
            <div>
              <h3>Suggest a dish</h3>
              <span>Share an idea for the menu</span>
            </div>
            <ArrowRight size={17} />
          </Link>
        </aside>
      </div>
      <MealHistory />
    </>
  )
}
export function MealDetailDetails({ meal }: { meal: Meal }) {
  const changes = meal.deviations.filter((d) => d.confirmed)
  return (
    <div className="stack">
      <section className="card panel">
        <h2>Rating breakdown</h2>
        <p>
          {meal.average === null ? 'No star ratings yet' : meal.average.toFixed(1) + ' out of 5'} ·{' '}
          {meal.ratingsCount} {meal.ratingsCount === 1 ? 'response' : 'responses'}
        </p>
        <div className="bar-list">
          {[5, 4, 3, 2, 1].map((n) => (
            <div key={n}>
              <span>{n} ★</span>
              <progress
                aria-label={n + ' star ratings'}
                max={Math.max(
                  1,
                  meal.distribution.reduce((sum, c) => sum + c, 0),
                )}
                value={meal.distribution[n - 1] ?? 0}
              />
              <strong>{meal.distribution[n - 1] ?? 0}</strong>
            </div>
          ))}
        </div>
      </section>
      <section className="card panel">
        <h2 className="inline">
          <Flag size={18} /> Confirmed menu changes
        </h2>
        {changes.length ? (
          <ul className="row-list">
            {changes.map((d) => (
              <li key={d.id}>
                {meal.items.find((i) => i.id === d.plannedItemId)?.name ?? 'Planned dish'} was
                replaced by <strong>{d.servedText}</strong>
              </li>
            ))}
          </ul>
        ) : (
          <p>No confirmed changes.</p>
        )}
      </section>
      <section className="card panel">
        <h2>Reported issues</h2>
        {meal.issues.length ? (
          <ul className="row-list">
            {meal.issues.map((i) => (
              <li key={i.id}>{i.text}</li>
            ))}
          </ul>
        ) : (
          <p>No issues reported.</p>
        )}
      </section>
    </div>
  )
}
