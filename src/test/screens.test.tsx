import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { axe } from 'jest-axe'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { ReactNode } from 'react'
import { keys } from '../shared/api/client'
import { MealCard, StarRating } from '../features/meals/MealCard'
import { ReportDialog } from '../features/issues/ReportDialog'
import { RequireRole } from '../features/auth/session'
import { Login } from '../features/auth/Login'
import { seed, student } from '../mocks/seed'
import { mealView } from '../mocks/views'
function mount(node: ReactNode, route = '/') {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, staleTime: Infinity } },
  })
  client.setQueryData(keys.me, student)
  client.setQueryData(keys.favourites, [])
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[route]}>{node}</MemoryRouter>
    </QueryClientProvider>,
  )
}
const data = seed(),
  model = data.meals.find((m) => m.slot === 'lunch')!
const meal = mealView(data, model, student)
afterEach(cleanup)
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
