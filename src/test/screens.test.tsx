import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { axe } from 'jest-axe'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { ReactNode } from 'react'
import { api, keys } from '../shared/api/client'
import { MealCard, StarRating } from '../features/meals/MealCard'
import { ReportDialog } from '../features/issues/ReportDialog'
import { RequireRole } from '../features/auth/session'
import { Login } from '../features/auth/Login'
import { Editor } from '../features/admin/menu-editor/Editor'
import { AdminAnnouncements } from '../features/admin/announcements/AdminAnnouncements'
import { seed, student } from '../mocks/seed'
import { mealView } from '../mocks/views'
function mount(node: ReactNode, route = '/', configure?: (client: QueryClient) => void) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, staleTime: Infinity } },
  })
  client.setQueryData(keys.me, student)
  client.setQueryData(keys.favourites, [])
  configure?.(client)
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[route]}>{node}</MemoryRouter>
    </QueryClientProvider>,
  )
}
const data = seed(),
  model = data.meals.find((m) => m.slot === 'lunch')!
const meal = mealView(data, model, student)
afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})
describe('student components', () => {
  it('exposes star values to keyboard and assistive technology', async () => {
    const rate = vi.fn()
    const { container } = render(<StarRating value={3} onRate={rate} />)
    expect(screen.getByRole('button', { name: '3 stars' })).toHaveAttribute('aria-pressed', 'true')
    fireEvent.click(screen.getByRole('button', { name: '5 stars' }))
    expect(rate).toHaveBeenCalledWith(5)
    expect((await axe(container)).violations).toEqual([])
  })
  it('shows dishes and disables ratings outside the meal window', async () => {
    const { container } = mount(<MealCard meal={meal} />)
    expect(screen.getByRole('article', { name: 'Lunch' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: '5 stars' })).toBeDisabled()
    expect(screen.getByText(meal.items[0].name)).toBeInTheDocument()
    expect((await axe(container)).violations).toEqual([])
  })
  it('opens the issue form and validates description', async () => {
    mount(<ReportDialog meal={meal} type="issue" onClose={() => {}} />)
    const dialog = await screen.findByRole('dialog', { name: 'Report an issue' })
    fireEvent.click(within(dialog).getByRole('button', { name: 'Submit issue' }))
    expect(await within(dialog).findByRole('alert')).toBeInTheDocument()
    expect((await axe(dialog)).violations).toEqual([])
  })
  it('requires a selected item and replacement in the deviation form', async () => {
    mount(<ReportDialog meal={meal} type="deviation" onClose={() => {}} />)
    const dialog = await screen.findByRole('dialog', { name: 'Menu not followed' })
    fireEvent.click(within(dialog).getByRole('button', { name: 'Report menu change' }))
    expect((await within(dialog).findAllByRole('alert')).length).toBe(2)
  })
  it('redirects a student away from admin routes', () => {
    mount(
      <Routes>
        <Route path="/" element={<h1>Student home</h1>} />
        <Route element={<RequireRole role="mess_admin" />}>
          <Route path="/admin" element={<h1>Admin page</h1>} />
        </Route>
      </Routes>,
      '/admin',
    )
    expect(screen.getByRole('heading', { name: 'Student home' })).toBeInTheDocument()
  })
  it('redirects an active session away from login', () => {
    mount(
      <Routes>
        <Route path="/" element={<h1>Student home</h1>} />
        <Route path="/login" element={<Login />} />
      </Routes>,
      '/login',
    )
    expect(screen.getByRole('heading', { name: 'Student home' })).toBeInTheDocument()
  })
})

describe('staff UI', () => {
  it('keeps staff login off the public student page', () => {
    mount(<Login />, '/login', (client) => client.setQueryData(keys.me, null))
    expect(screen.queryByText(/staff sign-in/i)).not.toBeInTheDocument()
    expect(screen.queryByText(/continue as mess admin/i)).not.toBeInTheDocument()
  })
  it('saves an edited recurring meal with its weekday and slot preserved', async () => {
    const save = vi.spyOn(api, 'saveWeeklyMeal').mockResolvedValue({ ok: true })
    const item = data.items[0]
    const template = { weekday: 1, slot: 'breakfast', itemIds: [item.id], servings: 2000 } as const
    mount(<Editor />, '/admin/menu', (client) => {
      client.setQueryData(keys.weeklyMenu, [{ ...template, itemIds: [item.id] }])
      client.setQueryData(keys.items, [item])
    })
    fireEvent.click(screen.getByRole('button', { name: 'Monday' }))
    fireEvent.click(screen.getByRole('button', { name: 'Edit breakfast' }))
    const dialog = await screen.findByRole('dialog')
    fireEvent.change(within(dialog).getByLabelText('Expected servings'), { target: { value: '2100' } })
    fireEvent.click(within(dialog).getByRole('button', { name: 'Save weekly meal' }))
    await vi.waitFor(() =>
      expect(save).toHaveBeenCalledWith({
        weekday: 1,
        slot: 'breakfast',
        itemIds: [item.id],
        servings: 2100,
      }),
    )
  })
  it('asks for confirmation before deleting an announcement', async () => {
    const notice = data.announcements[0]
    const remove = vi.spyOn(api, 'deleteAnnouncement').mockResolvedValue({ ok: true })
    mount(<AdminAnnouncements />, '/admin/announcements', (client) =>
      client.setQueryData(keys.adminAnnouncements, [notice]),
    )
    fireEvent.click(screen.getByRole('button', { name: 'Delete ' + notice.title }))
    expect(remove).not.toHaveBeenCalled()
    const dialog = await screen.findByRole('dialog', { name: 'Delete announcement?' })
    fireEvent.click(within(dialog).getByRole('button', { name: 'Delete announcement' }))
    await vi.waitFor(() => expect(remove).toHaveBeenCalledWith(notice.id))
  })
})
