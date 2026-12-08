import { useMutation, useQueryClient, type QueryClient } from '@tanstack/react-query'
import { keys } from '../../shared/api/client'
import type { Meal, RatingInput } from '../../shared/api/schema'
import { onlineOrQueue } from '../../shared/api/offline'
import { useNotice } from '../../shared/lib/ui'
import { useSession } from '../auth/session'
export async function patchMeal(client: QueryClient, id: string, fn: (old: Meal) => Meal) {
  await Promise.all([
    client.cancelQueries({ queryKey: ['meals'] }),
    client.cancelQueries({ queryKey: keys.meal(id) }),
  ])
  const lists = client.getQueriesData<Meal[]>({ queryKey: ['meals'] })
  const detail = client.getQueryData<Meal>(keys.meal(id))
  for (const [key, meals] of lists)
    if (meals)
      client.setQueryData(
        key,
        meals.map((m) => (m.id === id ? fn(m) : m)),
      )
  if (detail) client.setQueryData(keys.meal(id), fn(detail))
  return () => {
    for (const [key, meals] of lists)
      if (meals) {
        const previous = meals.find((m) => m.id === id)
        client.setQueryData<Meal[]>(key, (current) =>
          current?.map((m) => (m.id === id && previous ? previous : m)),
        )
      }
    if (detail) client.setQueryData(keys.meal(id), detail)
  }
}
export function useRate(meal: Meal) {
  const client = useQueryClient(),
    user = useSession().data,
    show = useNotice((s) => s.show)
  return useMutation({
    mutationFn: (body: RatingInput) =>
      onlineOrQueue(user!.id, { kind: 'rating', mealId: meal.id, body }),
    onMutate: (body) => patchMeal(client, meal.id, (m) => ({ ...m, myRating: body })),
    onError: (err, _value, rollback) => {
      rollback?.()
      show(err.message)
    },
    onSuccess: (queued) => {
      if (queued) {
        show('Rating saved offline. It will sync on reconnect.')
        return
      }
      show('Feedback saved.')
      void client.invalidateQueries({ queryKey: ['meals'] })
      void client.invalidateQueries({ queryKey: keys.meal(meal.id) })
      void client.invalidateQueries({ queryKey: ['admin'] })
    },
  })
}
