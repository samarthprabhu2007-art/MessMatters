import { addDays, format, parseISO } from 'date-fns'
import type { Slot } from '../api/schema'
const zone = 'Asia/Kolkata'
export const times: Record<Slot, [string, string]> = {
  breakfast: ['07:30', '09:30'],
  lunch: ['12:30', '14:30'],
  snacks: ['16:30', '18:00'],
  dinner: ['19:30', '21:30'],
}
export const dayAt = (date: Date) =>
  new Intl.DateTimeFormat('en-CA', {
    timeZone: zone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date)
export const today = () => dayAt(new Date())
export const shift = (day: string, count: number) =>
  format(addDays(parseISO(day), count), 'yyyy-MM-dd')
export const dateLabel = (day: string, pattern = 'EEE, d MMM') => format(parseISO(day), pattern)
export const at = (day: string, time: string) =>
  new Date(day + 'T' + time + ':00+05:30').toISOString()
export const timeLabel = (value: string) =>
  new Intl.DateTimeFormat('en-IN', {
    timeZone: zone,
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  }).format(new Date(value))
export const dateTimeLabel = (value: string) =>
  new Intl.DateTimeFormat('en-IN', {
    timeZone: zone,
    day: 'numeric',
    month: 'short',
    hour: 'numeric',
    minute: '2-digit',
  }).format(new Date(value))
export const localInput = (value: string) =>
  new Date(Date.parse(value) + 330 * 60000).toISOString().slice(0, 16)
export const inputIso = (value: string) => new Date(value + ':00+05:30').toISOString()
export const money = (value: number) =>
  new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(value)
export const label = (value: string) =>
  value === 'non_veg'
    ? 'Non-veg'
    : value === 'special_menu'
      ? 'Special menu'
      : value.charAt(0).toUpperCase() + value.slice(1).replaceAll('_', ' ')
export function ratingWindow(
  date: string,
  startsAt: string,
  now = Date.now(),
): 'upcoming' | 'open' | 'closed' {
  if (now < Date.parse(startsAt)) return 'upcoming'
  return now < Date.parse(at(shift(date, 1), '00:00')) ? 'open' : 'closed'
}
export const confirmed = (reporters: string[], threshold = 3) =>
  new Set(reporters).size >= threshold
export const mealCost = (items: { costPerServing: number }[], servings: number) =>
  items.reduce((sum, item) => sum + item.costPerServing * servings, 0)
export const average = (values: number[]) =>
  values.length ? Math.round((values.reduce((a, b) => a + b, 0) / values.length) * 10) / 10 : null
