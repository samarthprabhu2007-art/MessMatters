import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Pencil, Plus } from 'lucide-react'
import type { z } from 'zod'
import { api, keys } from '../../../shared/api/client'
import {
  itemInput,
  weeklyMealInput,
  slots,
  type WeeklyMeal,
  type MenuItem,
} from '../../../shared/api/schema'
import {
  Diet,
  Empty,
  Field,
  Heading,
  Modal,
  QueryState,
  Submit,
} from '../../../shared/components/ui'
import { label, money, today } from '../../../shared/lib/dates'
import { useNotice } from '../../../shared/lib/ui'
type MealValues = WeeklyMeal
type ItemValues = z.infer<typeof itemInput>
function useSaved(onClose: () => void, message: string) {
  const client = useQueryClient(),
    show = useNotice((s) => s.show)
  return () => {
    show(message)
    void client.invalidateQueries()
    onClose()
  }
}
function MealForm({
  meal,
  weekday,
  items,
  onClose,
}: {
  meal?: WeeklyMeal
  weekday: number
  items: MenuItem[]
  onClose: () => void
}) {
  const form = useForm<MealValues>({
    resolver: zodResolver(weeklyMealInput),
    defaultValues: meal ?? {
      weekday,
      slot: 'breakfast',
      itemIds: [],
      servings: 2000,
    },
  })
  const mutation = useMutation({
    mutationFn: (body: MealValues) => api.saveWeeklyMeal(body),
    onSuccess: useSaved(onClose, 'Weekly meal saved.'),
  })
  const { errors } = form.formState
  const selected = form.watch('itemIds')
  const [search, setSearch] = useState('')
  return (
    <form className="form" onSubmit={form.handleSubmit((body) => mutation.mutate(body))}>
      <div className="two-grid">
        <Field label="Day of week" error={errors.weekday?.message}>
          {meal ? (
            <>
              <input type="hidden" {...form.register('weekday', { valueAsNumber: true })} />
              <span>{weekdays[(meal.weekday + 6) % 7]}</span>
            </>
          ) : (
            <select {...form.register('weekday', { valueAsNumber: true })}>
              {weekdays.map((name, index) => (
                <option key={name} value={(index + 1) % 7}>
                  {name}
                </option>
              ))}
            </select>
          )}
        </Field>
        <Field label="Meal slot" error={errors.slot?.message}>
          {meal ? (
            <>
              <input type="hidden" {...form.register('slot')} />
              <span>{label(meal.slot)}</span>
            </>
          ) : (
            <select {...form.register('slot')}>
              {slots.map((slot) => (
                <option key={slot} value={slot}>
                  {label(slot)}
                </option>
              ))}
            </select>
          )}
        </Field>
      </div>
      <Field label="Expected servings" error={errors.servings?.message}>
        <input type="number" min="1" {...form.register('servings', { valueAsNumber: true })} />
      </Field>
      <fieldset className="field">
        <legend>Menu items</legend>
        <input
          aria-label="Search menu items"
          placeholder="Search dishes"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <div className="check-list">
          {items
            .filter((item) => item.name.toLowerCase().includes(search.toLowerCase()))
            .map((item) => (
              <label className="check-row" key={item.id}>
                <input
                  type="checkbox"
                  checked={selected.includes(item.id)}
                  onChange={(e) =>
                    form.setValue(
                      'itemIds',
                      e.target.checked
                        ? [...selected, item.id]
                        : selected.filter((x) => x !== item.id),
                      { shouldValidate: true },
                    )
                  }
                />
                <Diet veg={item.isVeg} />
                {item.name}
                <small>{money(item.costPerServing)}</small>
              </label>
            ))}
        </div>
        {errors.itemIds && <span className="field-error">{errors.itemIds.message}</span>}
      </fieldset>
      <p className="muted">
        Repeats every week until changed. Previously served meals keep their original menu.
      </p>
      <Submit busy={mutation.isPending} error={mutation.error}>
        Save weekly meal
      </Submit>
    </form>
  )
}
function ItemForm({ item, onClose }: { item?: MenuItem; onClose: () => void }) {
  const form = useForm<ItemValues>({
    resolver: zodResolver(itemInput),
    defaultValues: item ?? { name: '', category: 'Main', isVeg: true, costPerServing: 0 },
  })
  const mutation = useMutation({
    mutationFn: (body: ItemValues) => api.saveItem(item?.id, body),
    onSuccess: useSaved(onClose, 'Menu item saved.'),
  })
  const { errors } = form.formState
  return (
    <form className="form" onSubmit={form.handleSubmit((value) => mutation.mutate(value))}>
      <Field label="Item name" error={errors.name?.message}>
        <input {...form.register('name')} />
      </Field>
      <Field label="Category" error={errors.category?.message}>
        <input {...form.register('category')} />
      </Field>
      <Field label="Cost per serving (₹)" error={errors.costPerServing?.message}>
        <input
          type="number"
          min="0"
          step="0.01"
          {...form.register('costPerServing', { valueAsNumber: true })}
        />
      </Field>
      <label className="check-row">
        <input type="checkbox" {...form.register('isVeg')} /> Vegetarian
      </label>
      <Submit busy={mutation.isPending} error={mutation.error}>
        Save item
      </Submit>
    </form>
  )
}
const weekdays = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']
export function Editor() {
  const [params] = useSearchParams()
  const [weekday, setWeekday] = useState(() => new Date(today() + 'T12:00:00Z').getUTCDay()),
    [tab, setTab] = useState<'meals' | 'items'>(() =>
      params.get('tab') === 'items' ? 'items' : 'meals',
    ),
    [meal, setMeal] = useState<WeeklyMeal | 'new' | null>(null),
    [item, setItem] = useState<MenuItem | 'new' | null>(null)
  const meals = useQuery({
    queryKey: keys.weeklyMenu,
    queryFn: api.weeklyMenu,
  })
  const items = useQuery({ queryKey: keys.items, queryFn: api.items })
  const query = tab === 'meals' ? meals : items
  const needsFirstItem = items.data?.length === 0
  const dayMeals =
    meals.data
      ?.filter((m) => m.weekday === weekday)
      .sort((a, b) => slots.indexOf(a.slot) - slots.indexOf(b.slot)) ?? []
  return (
    <>
      <Heading
        title="Menu editor"
        sub="Set a repeating weekly menu and maintain per-serving food costs."
        action={
          <button
            className="button primary"
            disabled={tab === 'meals' && (!items.data || dayMeals.length === slots.length)}
            onClick={() => (tab === 'meals' && !needsFirstItem ? setMeal('new') : setItem('new'))}
          >
            <Plus size={18} /> {tab === 'meals' && !needsFirstItem ? 'Add meal' : 'Add item'}
          </button>
        }
      />
      <div className="toolbar">
        <div className="segmented">
          <button aria-pressed={tab === 'meals'} onClick={() => setTab('meals')}>
            Weekly menu
          </button>
          <button aria-pressed={tab === 'items'} onClick={() => setTab('items')}>
            Item catalogue
          </button>
        </div>
      </div>
      {tab === 'meals' && (
        <div className="card weekday-tabs" aria-label="Day of week">
          {weekdays.map((name, index) => (
            <button
              key={name}
              aria-label={name}
              aria-pressed={weekday === (index + 1) % 7}
              onClick={() => setWeekday((index + 1) % 7)}
            >
              {name.slice(0, 3)}
            </button>
          ))}
        </div>
      )}
      <QueryState loading={query.isPending} error={query.error} retry={query.refetch} />
      {tab === 'meals' && items.isError && (
        <QueryState loading={false} error={items.error} retry={items.refetch} />
      )}
      {tab === 'meals' &&
        meals.data &&
        (dayMeals.length ? (
          <div className="two-grid">
            {dayMeals.map((m) => (
              <article key={m.slot} className="card panel">
                <div className="between">
                  <h2>{label(m.slot)}</h2>
                  <button
                    className="icon-button"
                    aria-label={'Edit ' + m.slot}
                    onClick={() => setMeal(m)}
                  >
                    <Pencil size={17} />
                  </button>
                </div>
                <p>
                  {weekdays[(m.weekday + 6) % 7]} · {m.servings} servings
                </p>
                <ul className="dishes">
                  {m.itemIds
                    .flatMap((id) => (items.data ?? []).filter((i) => i.id === id))
                    .map((i) => (
                      <li key={i.id}>
                        <Diet veg={i.isVeg} />
                        {i.name}
                      </li>
                    ))}
                </ul>
              </article>
            ))}
          </div>
        ) : (
          <Empty
            title={
              needsFirstItem
                ? 'Add a menu item to schedule your first meal'
                : 'No meals scheduled for this weekday'
            }
          />
        ))}
      {tab === 'items' &&
        items.data &&
        (items.data.length ? (
          <div className="card table-card">
            <table>
              <thead>
                <tr>
                  <th>Item</th>
                  <th>Category</th>
                  <th>Cost per serving</th>
                  <th>
                    <span className="sr-only">Actions</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {items.data.map((i) => (
                  <tr key={i.id}>
                    <td>
                      <span className="inline">
                        <Diet veg={i.isVeg} />
                        {i.name}
                      </span>
                    </td>
                    <td>{i.category}</td>
                    <td>{money(i.costPerServing)}</td>
                    <td>
                      <button
                        className="icon-button"
                        aria-label={'Edit ' + i.name}
                        onClick={() => setItem(i)}
                      >
                        <Pencil size={17} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <Empty title="No items in the catalogue" />
        ))}
      {meal && (
        <Modal
          open
          title={meal === 'new' ? 'Add meal' : 'Edit ' + label(meal.slot)}
          description="Choose dishes and servings for this recurring weekday and meal slot."
          onChange={(visible) => {
            if (!visible) setMeal(null)
          }}
        >
          <MealForm
            meal={meal === 'new' ? undefined : meal}
            weekday={weekday}
            items={items.data ?? []}
            onClose={() => setMeal(null)}
          />
        </Modal>
      )}
      {item && (
        <Modal
          open
          title={item === 'new' ? 'Add menu item' : 'Edit ' + item.name}
          description="Set the dietary marker and cost per serving."
          onChange={(visible) => {
            if (!visible) setItem(null)
          }}
        >
          <ItemForm item={item === 'new' ? undefined : item} onClose={() => setItem(null)} />
        </Modal>
      )}
    </>
  )
}
