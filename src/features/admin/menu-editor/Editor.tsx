import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Pencil, Plus } from 'lucide-react'
import type { z } from 'zod'
import { api, keys } from '../../../shared/api/client'
import { itemInput, mealInput, slots, type Meal, type MenuItem } from '../../../shared/api/schema'
import {
  Badge,
  Diet,
  Empty,
  Field,
  Heading,
  Modal,
  QueryState,
  Submit,
} from '../../../shared/components/ui'
import { dateLabel, label, money, today } from '../../../shared/lib/dates'
import { useNotice } from '../../../shared/lib/ui'
type MealValues = z.infer<typeof mealInput>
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
  day,
  items,
  onClose,
}: {
  meal?: Meal
  day: string
  items: MenuItem[]
  onClose: () => void
}) {
  const form = useForm<MealValues>({
    resolver: zodResolver(mealInput),
    defaultValues: meal ?? {
      date: day,
      slot: 'breakfast',
      itemIds: [],
      servings: 150,
      isSpecialDay: false,
      specialDayLabel: '',
    },
  })
  const mutation = useMutation({
    mutationFn: (body: MealValues) => api.saveMeal(meal?.id, body),
    onSuccess: useSaved(onClose, 'Meal saved.'),
  })
  const { errors } = form.formState
  const selected = form.watch('itemIds')
  return (
    <form className="form" onSubmit={form.handleSubmit((body) => mutation.mutate(body))}>
      <div className="two-grid">
        <Field label="Meal date" error={errors.date?.message}>
          <input type="date" {...form.register('date')} />
        </Field>
        <Field label="Meal slot" error={errors.slot?.message}>
          <select {...form.register('slot')}>
            {slots.map((slot) => (
              <option key={slot} value={slot}>
                {label(slot)}
              </option>
            ))}
          </select>
        </Field>
      </div>
      <Field label="Expected servings" error={errors.servings?.message}>
        <input type="number" min="1" {...form.register('servings', { valueAsNumber: true })} />
      </Field>
      <fieldset className="field">
        <legend>Menu items</legend>
        <div className="check-list">
          {items.map((item) => (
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
      <label className="check-row">
        <input type="checkbox" {...form.register('isSpecialDay')} /> Special day
      </label>
      {form.watch('isSpecialDay') && (
        <Field label="Special day label" error={errors.specialDayLabel?.message}>
          <input {...form.register('specialDayLabel')} placeholder="e.g. Festive dinner" />
        </Field>
      )}
      <Submit busy={mutation.isPending} error={mutation.error}>
        Save meal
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
export function Editor() {
  const [day, setDay] = useState(today),
    [tab, setTab] = useState<'meals' | 'items'>('meals'),
    [meal, setMeal] = useState<Meal | 'new' | null>(null),
    [item, setItem] = useState<MenuItem | 'new' | null>(null)
  const meals = useQuery({
    queryKey: keys.adminMeals(day, day),
    queryFn: () => api.adminMeals(day, day),
  })
  const items = useQuery({ queryKey: keys.items, queryFn: api.items })
  const query = tab === 'meals' ? meals : items
  const needsFirstItem = items.data?.length === 0
  return (
    <>
      <Heading
        title="Menu editor"
        sub="Plan daily meals and maintain the item catalogue."
        action={
          <button
            className="button primary"
            disabled={tab === 'meals' && !items.data}
            onClick={() => (tab === 'meals' && !needsFirstItem ? setMeal('new') : setItem('new'))}
          >
            <Plus size={18} /> {tab === 'meals' && !needsFirstItem ? 'Add meal' : 'Add item'}
          </button>
        }
      />
      <div className="toolbar">
        <div className="segmented">
          <button aria-pressed={tab === 'meals'} onClick={() => setTab('meals')}>
            Meals
          </button>
          <button aria-pressed={tab === 'items'} onClick={() => setTab('items')}>
            Item catalogue
          </button>
        </div>
        {tab === 'meals' && (
          <label className="filter-control">
            <span className="sr-only">Menu editor date</span>
            <input
              type="date"
              value={day}
              onChange={(e) => {
                if (e.target.value) setDay(e.target.value)
              }}
            />
          </label>
        )}
      </div>
      <QueryState loading={query.isPending} error={query.error} retry={query.refetch} />
      {tab === 'meals' && items.isError && (
        <QueryState loading={false} error={items.error} retry={items.refetch} />
      )}
      {tab === 'meals' &&
        meals.data &&
        (meals.data.length ? (
          <div className="two-grid">
            {meals.data.map((m) => (
              <article key={m.id} className="card panel">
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
                  {dateLabel(m.date)} · {m.servings} servings
                </p>
                <ul className="dishes">
                  {m.items.map((i) => (
                    <li key={i.id}>
                      <Diet veg={i.isVeg} />
                      {i.name}
                    </li>
                  ))}
                </ul>
                {m.isSpecialDay && (
                  <Badge tone="warning">{m.specialDayLabel || 'Special day'}</Badge>
                )}
              </article>
            ))}
          </div>
        ) : (
          <Empty
            title={
              needsFirstItem
                ? 'Add a menu item to schedule your first meal'
                : 'No meals scheduled for this date'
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
          description="Choose dishes, servings and the assigned meal slot."
          onChange={(visible) => {
            if (!visible) setMeal(null)
          }}
        >
          <MealForm
            meal={meal === 'new' ? undefined : meal}
            day={day}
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
