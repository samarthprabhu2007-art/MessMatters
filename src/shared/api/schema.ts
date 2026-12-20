import { z } from 'zod'
export const slots = ['breakfast', 'lunch', 'snacks', 'dinner'] as const
export const categories = ['hygiene', 'taste', 'quantity', 'repetitive', 'other'] as const
export const issueStatuses = ['open', 'acknowledged', 'resolved'] as const
export const announcementTypes = ['closure', 'special_menu', 'general'] as const
export const pollOptions = ['veg', 'non_veg', 'skip'] as const
export const daySchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/)
const iso = z.string().datetime({ offset: true })
const id = z.string().min(1)
const description = z.string().trim().min(3).max(800)
export const userSchema = z.object({
  id,
  email: z.string().email(),
  name: id,
  role: z.enum(['student', 'mess_admin']),
  hostelBlock: z.string().optional(),
  year: z.number().int().optional(),
})
export const itemInput = z.object({
  name: z.string().trim().min(2).max(80),
  isVeg: z.boolean(),
  category: id,
  costPerServing: z.number().finite().min(0).max(10000),
})
export const itemSchema = itemInput.extend({ id })
export const ratingInput = z
  .object({ stars: z.number().int().min(1).max(5).nullable(), liked: z.boolean().nullable() })
  .refine((v) => v.stars !== null || v.liked !== null, 'Choose a rating or reaction')
export const ratingSchema = z.object({
  id,
  mealId: id,
  userId: id,
  stars: z.number().int().min(1).max(5).nullable(),
  liked: z.boolean().nullable(),
  createdAt: iso,
  updatedAt: iso,
})
export const issueInput = z.object({
  category: z.enum(categories),
  text: description,
  photoUrl: z
    .string()
    .regex(/^data:image\/(jpeg|png|webp);base64,/)
    .max(1500000)
    .optional(),
})
export const issueSchema = issueInput.extend({
  id,
  mealId: id.optional(),
  status: z.enum(issueStatuses),
  createdAt: iso,
})
export const adminIssueSchema = issueSchema.extend({
  meal: z.object({ date: daySchema, slot: z.enum(slots) }).optional(),
})
export const deviationInput = z.object({
  plannedItemId: id,
  servedText: z.string().trim().min(2).max(140),
})
export const deviationSchema = deviationInput.extend({
  id,
  mealId: id,
  reportCount: z.number(),
  confirmed: z.boolean(),
})
export const mealInput = z.object({
  date: daySchema,
  slot: z.enum(slots),
  itemIds: z.array(id).min(1, 'Choose at least one item'),
  isSpecialDay: z.boolean(),
  specialDayLabel: z.string().trim().max(100).optional(),
  servings: z.number().int().min(1).max(10000),
})
export const weeklyMealInput = mealInput
  .omit({ date: true, isSpecialDay: true, specialDayLabel: true })
  .extend({
    weekday: z.number().int().min(0).max(6),
  })
export type WeeklyMeal = z.infer<typeof weeklyMealInput>
export const mealSchema = mealInput.extend({
  id,
  items: z.array(itemSchema),
  startsAt: iso,
  endsAt: iso,
  average: z.number().nullable(),
  ratingsCount: z.number(),
  deviationCount: z.number(),
  myRating: ratingInput.nullable(),
  distribution: z.array(z.number()),
  deviations: z.array(deviationSchema),
  issues: z.array(issueSchema),
})
const announcementFields = z.object({
  title: z.string().trim().min(3).max(100),
  body: description,
  type: z.enum(announcementTypes),
  startsAt: iso,
  endsAt: iso,
  pinned: z.boolean(),
})
export const announcementInput = announcementFields.refine(
  (v) => Date.parse(v.endsAt) > Date.parse(v.startsAt),
  'End time must follow start time',
)
export const announcementSchema = announcementFields.extend({ id })
export const suggestionInput = z.object({ text: z.string().trim().min(3).max(200) })
export const suggestionSchema = suggestionInput.extend({
  id,
  votes: z.number(),
  voted: z.boolean(),
  status: z.enum(['new', 'considered', 'added']),
})
export const favouriteSchema = z.object({
  item: itemSchema,
  nextMeal: z.object({ id, date: daySchema, slot: z.enum(slots) }).nullable(),
})
export const pollInput = z.object({
  date: daySchema,
  slot: z.enum(slots),
  question: z.string().trim().min(5).max(160),
  closesAt: iso,
})
export const pollSchema = pollInput.extend({
  id,
  options: z.array(z.enum(pollOptions)),
  myVote: z.enum(pollOptions).nullable(),
  counts: z.object({ veg: z.number(), non_veg: z.number(), skip: z.number() }),
})
const mealScore = z.object({
  id,
  date: daySchema,
  slot: z.enum(slots),
  name: z.string(),
  average: z.number(),
  count: z.number(),
})
export const dashboardSchema = z.object({
  average: z.number().nullable(),
  responses: z.number(),
  issues: z.number(),
  deviations: z.number(),
  confirmedDeviations: z.number(),
  trend: z.array(z.object({ date: daySchema, average: z.number(), count: z.number() })),
  categories: z.array(z.object({ name: z.enum(categories), count: z.number() })),
  best: z.array(mealScore),
  worst: z.array(mealScore),
})
export const budgetSchema = z.object({
  date: daySchema,
  targetBudget: z.number(),
  plannedCost: z.number(),
  perMealCost: z.array(z.object({ slot: z.enum(slots), cost: z.number(), servings: z.number() })),
})
export const reportSchema = z.object({
  month: z.string(),
  dashboard: dashboardSchema,
  slots: z.array(z.object({ slot: z.enum(slots), average: z.number(), count: z.number() })),
  items: z.array(z.object({ name: z.string(), average: z.number(), count: z.number() })),
  issues: z.array(issueSchema),
  deviations: z.array(deviationSchema.extend({ itemName: z.string() })),
  suggestions: z.array(suggestionSchema),
  favourites: z.array(z.object({ name: z.string(), count: z.number() })),
  budget: z.array(budgetSchema),
})
export const okSchema = z.object({ ok: z.literal(true) })
export type User = z.infer<typeof userSchema>
export type Meal = z.infer<typeof mealSchema>
export type MenuItem = z.infer<typeof itemSchema>
export type RatingInput = z.infer<typeof ratingInput>
export type Issue = z.infer<typeof issueSchema>
export type Announcement = z.infer<typeof announcementSchema>
export type Poll = z.infer<typeof pollSchema>
export type Slot = (typeof slots)[number]
export type PollOption = (typeof pollOptions)[number]
export type Budget = z.infer<typeof budgetSchema>
