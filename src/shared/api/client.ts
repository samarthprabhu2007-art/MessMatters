import type { z } from 'zod'
import { apiBase } from './env'
import * as s from './schema'
export class ApiError extends Error {
  constructor(
    message: string,
    public status: number,
  ) {
    super(message)
  }
}
export async function request<T>(
  path: string,
  schema: z.ZodType<T>,
  method = 'GET',
  body?: unknown,
): Promise<T> {
  const response = await fetch(apiBase + path, {
    method,
    credentials: 'include',
    headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  })
  const value: unknown = await response.json().catch(() => null)
  if (!response.ok)
    throw new ApiError(
      value && typeof value === 'object' && 'message' in value
        ? String(value.message)
        : 'Request failed. Please try again.',
      response.status,
    )
  return schema.parse(value)
}
export const keys = {
  me: ['me'],
  meals: (from: string, to: string) => ['meals', { from, to }],
  meal: (id: string) => ['meal', id],
  announcements: ['announcements'],
  suggestions: ['suggestions'],
  favourites: ['favourites'],
  polls: ['polls'],
  poll: (id: string) => ['poll', id],
  adminMeals: (from: string, to: string) => ['admin', 'meals', from, to],
  items: ['admin', 'items'],
  weeklyMenu: ['admin', 'weekly-menu'],
  adminAnnouncements: ['admin', 'announcements'],
  adminIssues: ['admin', 'issues'],
  adminPolls: ['admin', 'polls'],
  dashboard: (range: number) => ['admin', 'dashboard', range],
  budget: (from: string, to: string) => ['admin', 'budget', from, to],
  report: (month: string) => ['admin', 'report', month],
}
const rangePath = (from: string, to: string) => '?' + new URLSearchParams({ from, to })
export const api = {
  me: () => request('/me', s.userSchema),
  signIn: (idToken: string) => request('/auth/google', s.userSchema, 'POST', { idToken }),
  signInStaff: (credentials: { email: string; password: string }) =>
    request('/auth/staff', s.userSchema, 'POST', credentials),
  signOut: () => request('/auth/logout', s.okSchema, 'POST'),
  meals: (from: string, to: string) =>
    request('/meals' + rangePath(from, to), s.mealSchema.array()),
  meal: (id: string) => request('/meals/' + id, s.mealSchema),
  rate: (id: string, body: s.RatingInput) =>
    request('/meals/' + id + '/rating', s.ratingInput, 'PUT', body),
  issue: (id: string, body: z.infer<typeof s.issueInput>) =>
    request('/meals/' + id + '/issues', s.issueSchema, 'POST', body),
  deviation: (id: string, body: z.infer<typeof s.deviationInput>) =>
    request('/meals/' + id + '/deviations', s.deviationSchema, 'POST', body),
  announcements: () => request('/announcements', s.announcementSchema.array()),
  suggestions: () => request('/suggestions', s.suggestionSchema.array()),
  suggest: (body: z.infer<typeof s.suggestionInput>) =>
    request('/suggestions', s.suggestionSchema, 'POST', body),
  voteSuggestion: (id: string) =>
    request('/suggestions/' + id + '/vote', s.suggestionSchema, 'POST'),
  favourites: () => request('/favourites', s.favouriteSchema.array()),
  favourite: (id: string) => request('/favourites/' + id, s.favouriteSchema.array(), 'PUT'),
  polls: () => request('/polls/active', s.pollSchema.array()),
  poll: (id: string) => request('/polls/' + id, s.pollSchema),
  votePoll: (id: string, option: s.PollOption) =>
    request('/polls/' + id + '/vote', s.pollSchema, 'PUT', { option }),
  adminMeals: (from: string, to: string) =>
    request('/admin/meals' + rangePath(from, to), s.mealSchema.array()),
  saveMeal: (id: string | undefined, body: z.infer<typeof s.mealInput>) =>
    request('/admin/meals' + (id ? '/' + id : ''), s.mealSchema, id ? 'PUT' : 'POST', body),
  weeklyMenu: () => request('/admin/weekly-menu', s.weeklyMealInput.array()),
  saveWeeklyMeal: (body: s.WeeklyMeal) => request('/admin/weekly-menu', s.okSchema, 'PUT', body),
  deleteAnnouncement: (id: string) => request('/admin/announcements/' + id, s.okSchema, 'DELETE'),
  items: () => request('/admin/items', s.itemSchema.array()),
  saveItem: (id: string | undefined, body: z.infer<typeof s.itemInput>) =>
    request('/admin/items' + (id ? '/' + id : ''), s.itemSchema, id ? 'PUT' : 'POST', body),
  adminAnnouncements: () => request('/admin/announcements', s.announcementSchema.array()),
  postAnnouncement: (body: z.infer<typeof s.announcementInput>) =>
    request('/admin/announcements', s.announcementSchema, 'POST', body),
  adminIssues: () => request('/admin/issues', s.adminIssueSchema.array()),
  issueStatus: (id: string, status: s.Issue['status']) =>
    request('/admin/issues/' + id, s.issueSchema, 'PATCH', { status }),
  adminPolls: () => request('/admin/polls', s.pollSchema.array()),
  postPoll: (body: z.infer<typeof s.pollInput>) =>
    request('/admin/polls', s.pollSchema, 'POST', body),
  dashboard: (range: number) => request('/admin/dashboard?range=' + range, s.dashboardSchema),
  budget: (from: string, to: string) =>
    request('/admin/budget' + rangePath(from, to), s.budgetSchema.array()),
  report: (month: string) => request('/admin/reports/monthly?month=' + month, s.reportSchema),
}
