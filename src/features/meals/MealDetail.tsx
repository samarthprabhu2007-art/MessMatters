import { MealHistory } from '../history/MealHistory'
import { useParams } from 'react-router-dom'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { api, keys } from '../../shared/api/client'
import type { Meal } from '../../shared/api/schema'
import { Heading, QueryState } from '../../shared/components/ui'
import { dateLabel, label } from '../../shared/lib/dates'
import { MealCard } from './MealCard'
import { MealDetailDetails } from './Today'
export function MealDetail() {
  const id = useParams().mealId ?? ''
  const client = useQueryClient()
  const query = useQuery({
    queryKey: keys.meal(id),
    queryFn: () => api.meal(id),
    initialData: () =>
      client
        .getQueriesData<Meal[]>({ queryKey: ['meals'] })
        .flatMap(([, meals]) => meals ?? [])
        .find((meal) => meal.id === id),
    initialDataUpdatedAt: 0,
  })
  return (
    <>
      <Heading
        title={query.data ? label(query.data.slot) + ' details' : 'Meal details'}
        sub={query.data ? dateLabel(query.data.date, 'EEEE, d MMMM') : undefined}
      />
      <QueryState
        loading={query.isPending}
        error={query.data ? null : query.error}
        retry={query.refetch}
      />
      {query.data && (
        <div className="detail-grid">
          <MealCard meal={query.data} detail />
          <MealDetailDetails meal={query.data} />
        </div>
      )}
      {query.data && <MealHistory date={query.data.date} slot={query.data.slot} />}
    </>
  )
}
