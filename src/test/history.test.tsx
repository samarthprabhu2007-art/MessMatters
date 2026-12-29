import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, it } from 'vitest'
import { MealHistory } from '../features/history/MealHistory'
import { historyDays, historyMeals, summarize } from '../features/history/historyData'

afterEach(cleanup)

it('keeps the anonymous sample snapshot complete and weights every star equally', () => {
  expect(historyDays).toHaveLength(14)
  expect(historyDays.every((d) => new Set(d.meals.map((m) => m.slot)).size === 4)).toBe(true)
  expect(historyMeals).toHaveLength(56)
  expect(historyMeals.filter((m) => m.feedback)).toHaveLength(15)
  const totals = summarize(historyMeals)
  expect(totals.count).toBe(374)
  expect(totals.average).toBeCloseTo(3.13369, 5)
  expect(JSON.stringify(historyMeals)).not.toMatch(/@|userId|email/)
})

it('shows the disclosure and switches between days', () => {
  render(<MealHistory />)
  expect(screen.getByText('Historical data generated for testing purposes.')).toBeVisible()
  expect(screen.getByText('Sample data')).toBeVisible()
  expect(screen.getByRole('button', { name: /29 December/ })).toHaveAttribute(
    'aria-pressed',
    'true',
  )
  fireEvent.click(screen.getByRole('button', { name: /16 December/ }))
  expect(screen.getByRole('button', { name: /16 December/ })).toHaveAttribute(
    'aria-pressed',
    'true',
  )
  expect(screen.getByText(/34 ratings/, { selector: '.history-date span' })).toBeVisible()
})

it('scopes meal history to one date and slot and hides it outside the snapshot', () => {
  const { rerender, container } = render(<MealHistory date="2026-12-29" slot="breakfast" />)
  expect(screen.getAllByRole('article')).toHaveLength(1)
  expect(screen.getByText(/methi paratha was a little tough/)).toBeVisible()
  rerender(<MealHistory date="2026-12-30" />)
  expect(container).toBeEmptyDOMElement()
})
