import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Heart } from 'lucide-react'
import { api, keys } from '../../shared/api/client'
import type { MenuItem } from '../../shared/api/schema'
import { Diet, Empty, Heading, QueryState, TextLink } from '../../shared/components/ui'
import { dateLabel, label } from '../../shared/lib/dates'
import { useNotice } from '../../shared/lib/ui'
export const useFavourites = () => useQuery({ queryKey: keys.favourites, queryFn: api.favourites })
type FavouritesData = Awaited<ReturnType<typeof api.favourites>>
export function useToggleFavourite() {
  const client = useQueryClient(),
    show = useNotice((s) => s.show)
  return useMutation({
    mutationFn: (item: MenuItem) => api.favourite(item.id),
    onMutate: async (item) => {
      await client.cancelQueries({ queryKey: keys.favourites })
      const current = client.getQueryData<FavouritesData>(keys.favourites)
      client.setQueryData<FavouritesData>(keys.favourites, (old) =>
        old?.some((f) => f.item.id === item.id)
          ? old.filter((f) => f.item.id !== item.id)
          : [...(old ?? []), { item, nextMeal: null }],
      )
      return current
    },
    onError: (error, _item, old) => {
      if (old) client.setQueryData(keys.favourites, old)
      else client.removeQueries({ queryKey: keys.favourites, exact: true })
      show(error.message)
    },
    onSuccess: (data) => {
      client.setQueryData(keys.favourites, data)
      show('Favourites updated.')
    },
    onSettled: () => void client.invalidateQueries({ queryKey: keys.favourites }),
  })
}
export function Favourites() {
  const query = useFavourites(),
    toggle = useToggleFavourite()
  return (
    <>
      <Heading
        title="Favourites"
        sub="Save dishes you love and see when they’re being served again."
      />
      <QueryState loading={query.isPending} error={query.error} retry={query.refetch} />
      {query.data &&
        (query.data.length ? (
          <div className="catalogue-grid">
            {query.data.map(({ item, nextMeal }) => (
              <article className="card panel" key={item.id}>
                <div className="between">
                  <Diet veg={item.isVeg} />
                  <button
                    className="icon-button favourite on"
                    aria-label={'Remove ' + item.name + ' from favourites'}
                    aria-pressed="true"
                    disabled={toggle.isPending}
                    onClick={() => toggle.mutate(item)}
                  >
                    <Heart size={19} />
                  </button>
                </div>
                <h3>{item.name}</h3>
                {nextMeal ? (
                  <TextLink to={'/meal/' + nextMeal.id}>
                    {dateLabel(nextMeal.date)} · {label(nextMeal.slot)}
                  </TextLink>
                ) : (
                  <p>No upcoming serving listed.</p>
                )}
              </article>
            ))}
          </div>
        ) : (
          <>
            <Empty
              title="No favourites saved"
              detail="Open a meal and tap the heart beside a dish."
            />
            <TextLink to="/menu">Browse the menu</TextLink>
          </>
        ))}
    </>
  )
}
