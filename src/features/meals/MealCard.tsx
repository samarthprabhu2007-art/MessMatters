import {
  ChevronRight,
  Clock3,
  Coffee,
  Flag,
  Heart,
  MessageSquareWarning,
  MoonStar,
  Star,
  Sun,
  Sunrise,
  ThumbsDown,
  ThumbsUp,
  Utensils,
  Check,
} from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import type { Meal } from '../../shared/api/schema'
import { Badge, Diet } from '../../shared/components/ui'
import { label, ratingWindow, timeLabel } from '../../shared/lib/dates'
import { useSession } from '../auth/session'
import { ReportDialog } from '../issues/ReportDialog'
import { useFavourites, useToggleFavourite } from '../favourites/Favourites'
import { useRate } from './mutations'
import { useQueue } from '../../shared/api/offline'
export const mealIcon = { breakfast: Sunrise, lunch: Sun, snacks: Coffee, dinner: MoonStar }
export function StarRating({
  value,
  disabled,
  onRate,
}: {
  value: number | null
  disabled?: boolean
  onRate: (value: number) => void
}) {
  const [hover, setHover] = useState<number | null>(null)
  return (
    <div
      className="stars"
      role="group"
      aria-label="Star rating"
      onMouseLeave={() => setHover(null)}
    >
      {[1, 2, 3, 4, 5].map((n) => (
        <button
          type="button"
          key={n}
          disabled={disabled}
          aria-label={n === 1 ? '1 star' : n + ' stars'}
          aria-pressed={value === n}
          className={(hover ?? value ?? 0) >= n ? 'filled' : ''}
          onMouseEnter={() => setHover(n)}
          onClick={() => onRate(n)}
        >
          <Star size={20} strokeWidth={1.65} />
        </button>
      ))}
    </div>
  )
}
export function ItemList({ meal, controls = false }: { meal: Meal; controls?: boolean }) {
  const { data: favourites } = useFavourites(),
    toggle = useToggleFavourite()
  return (
    <ul className={'dishes ' + (controls ? 'dishes-expanded' : '')}>
      {meal.items.map((item) => {
        const saved = favourites?.some((f) => f.item.id === item.id) ?? false
        return (
          <li key={item.id}>
            <Diet veg={item.isVeg} />
            <span>{item.name}</span>
            {controls ? (
              <button
                type="button"
                className={'icon-button favourite ' + (saved ? 'on' : '')}
                aria-label={
                  (saved ? 'Remove ' : 'Save ') +
                  item.name +
                  (saved ? ' from favourites' : ' to favourites')
                }
                aria-pressed={saved}
                disabled={toggle.isPending}
                onClick={() => toggle.mutate(item)}
              >
                <Heart size={18} />
              </button>
            ) : (
              saved && <Heart size={13} fill="currentColor" aria-label="Favourite" />
            )}
          </li>
        )
      })}
    </ul>
  )
}
export function MealCard({ meal, detail = false }: { meal: Meal; detail?: boolean }) {
  const Icon = mealIcon[meal.slot] ?? Utensils
  const [dialog, setDialog] = useState<'issue' | 'deviation' | null>(null)
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 30_000)
    return () => window.clearInterval(id)
  }, [])
  const windowState = ratingWindow(meal.date, meal.startsAt, now)
  const active = windowState === 'open',
    serving = active && now < Date.parse(meal.endsAt)
  const userId = useSession().data?.id
  const pending = useQueue((s) =>
    s.queue.findLast((q) => q.kind === 'rating' && q.userId === userId && q.mealId === meal.id),
  )
  const rate = useRate(meal)
  const value =
    pending?.kind === 'rating' ? pending.body : (meal.myRating ?? { stars: null, liked: null })
  return (
    <article
      className={'card meal-card ' + meal.slot + (detail ? ' detail-card' : '')}
      aria-label={label(meal.slot)}
    >
      <div className="meal-head">
        <span className={'tile ' + meal.slot}>
          <Icon size={22} strokeWidth={1.85} />
        </span>
        <div>
          <h3>{label(meal.slot)}</h3>
          <span className="meal-time">
            <Clock3 size={13} /> {timeLabel(meal.startsAt)} – {timeLabel(meal.endsAt)}
          </span>
        </div>
        {!detail && (
          <Link
            className="icon-button meal-chevron"
            aria-label={label(meal.slot) + ' details'}
            to={'/meal/' + meal.id}
          >
            <ChevronRight size={19} />
          </Link>
        )}
      </div>
      <div className="meal-body">
        {(serving || meal.deviationCount > 0 || meal.isSpecialDay) && (
          <div className="badges meal-badges">
            {serving && (
              <Badge tone="positive">
                <i /> Serving now
              </Badge>
            )}
            {meal.isSpecialDay && <Badge tone="warning">Special menu</Badge>}
            {meal.deviationCount > 0 && (
              <Badge tone="negative">
                {meal.deviationCount} confirmed {meal.deviationCount === 1 ? 'change' : 'changes'}
              </Badge>
            )}
          </div>
        )}
        <ItemList meal={meal} controls={detail} />
      </div>
      <div className="meal-rating">
        <div className="between">
          <strong>
            {value.stars || value.liked !== null ? (
              <>
                <Check size={14} /> {pending ? 'Will sync' : 'Your feedback'}
              </>
            ) : (
              'Rate this meal'
            )}
          </strong>
          {meal.average !== null && (
            <span className="avg">
              <Star size={13} fill="currentColor" /> {meal.average.toFixed(1)}
            </span>
          )}
        </div>
        <div className="rating-line">
          <StarRating
            value={value.stars}
            disabled={!active || rate.isPending}
            onRate={(stars) => rate.mutate({ ...value, stars })}
          />
          <div className="reactions">
            <button
              type="button"
              aria-label="Like meal"
              title="Like meal"
              aria-pressed={value.liked === true}
              disabled={!active || rate.isPending}
              onClick={() => rate.mutate({ ...value, liked: true })}
            >
              <ThumbsUp size={16} />
            </button>
            <button
              type="button"
              aria-label="Dislike meal"
              title="Dislike meal"
              aria-pressed={value.liked === false}
              disabled={!active || rate.isPending}
              onClick={() => rate.mutate({ ...value, liked: false })}
            >
              <ThumbsDown size={16} />
            </button>
          </div>
        </div>
        {!active && (
          <p className="hint">
            {windowState === 'upcoming'
              ? 'Rating opens at ' + timeLabel(meal.startsAt)
              : 'Ratings have closed for this meal.'}
          </p>
        )}
      </div>
      <div className="meal-footer">
        <button onClick={() => setDialog('deviation')} disabled={windowState === 'upcoming'}>
          <Flag size={15} /> Menu not followed
        </button>
        <button onClick={() => setDialog('issue')} disabled={windowState === 'upcoming'}>
          <MessageSquareWarning size={15} /> Report issue
        </button>
      </div>
      {dialog && <ReportDialog meal={meal} type={dialog} onClose={() => setDialog(null)} />}
    </article>
  )
}
