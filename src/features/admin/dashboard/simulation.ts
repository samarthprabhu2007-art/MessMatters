import type { Meal } from '../../../shared/api/schema'
import { dashboardView, type Database } from '../../../shared/api/views'
import { at, times } from '../../../shared/lib/dates'

export const simulationFrom = '2026-12-14'
export const simulationTo = '2026-12-29'
export const simulationGroups = { active: 20, moderate: 5, occasional: 7 }

const fictionalNames = [
  'John Doe',
  'Jane Doe',
  'Alex Doe',
  'Jordan Doe',
  'Taylor Doe',
  'Casey Doe',
  'Morgan Doe',
  'Riley Doe',
  'Jamie Doe',
  'Sam Doe',
  'Avery Doe',
  'Robin Doe',
  'Cameron Doe',
  'Drew Doe',
  'Charlie Doe',
  'Reese Doe',
  'Skyler Doe',
  'Blake Doe',
  'Quinn Doe',
  'Rowan Doe',
  'Emerson Doe',
  'Parker Doe',
  'Finley Doe',
  'Hayden Doe',
  'Dakota Doe',
  'Kendall Doe',
  'Marley Doe',
  'Terry Doe',
  'Sidney Doe',
  'Jesse Doe',
  'Bailey Doe',
  'Rory Doe',
]

const complaintTemplates = {
  oily: [
    'Food was quite oily today.',
    'The curry had too much oil.',
    'Less oil would make this meal better.',
  ],
  cold: [
    'Chapatis were cold when served.',
    'The rotis were already cold by serving time.',
    'Please serve the chapatis warm.',
  ],
  shortage: [
    'A dish ran out before the end of the meal.',
    'There was not enough food at the counter.',
    'Some items were unavailable by the time I arrived.',
  ],
  hygiene: [
    'The serving counter needed cleaning.',
    'Please check the cleanliness of the plates.',
    'The dining area could have been cleaner.',
  ],
  changed: [
    'The meal served differed from the published menu.',
    'One of the listed dishes was missing.',
    'Please update the menu when items change.',
  ],
  taste: [
    'The seasoning was a little bland.',
    'The flavour could be improved.',
    'The taste was inconsistent today.',
    'The spices were not balanced.',
    'The meal needed more flavour.',
    'The texture could have been better.',
    'The preparation was below expectations.',
    'The food could have been served fresher.',
    'The seasoning needs some improvement.',
    'The taste was average today.',
  ],
}

function seededRandom() {
  let state = 14122026
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0
    return state / 4294967296
  }
}

export function simulatePilot(source: Meal[]) {
  const random = seededRandom()
  const db: Database = {
    meals: [],
    items: [],
    ratings: [],
    issues: [],
    deviations: [],
    announcements: [],
    suggestions: [],
    favourites: [],
    polls: [],
    votes: [],
  }
  const students = Array.from({ length: 32 }, (_, index) => ({
    id: 'simulation-student-' + (index + 1),
    name: fictionalNames[index],
    email: 'messmatters.demo' + String(index + 1).padStart(2, '0') + '@rvce.edu.in',
    activity: index < 20 ? 'Highly active' : index < 25 ? 'Moderately active' : 'Occasional',
    participation: (index < 20 ? 0.62 : index < 25 ? 0.29 : 0.09) * (0.8 + random() * 0.4),
    preference: (random() - 0.5) * 1.2,
  }))
  const meals = source
    .filter((m) => m.date >= simulationFrom && m.date <= simulationTo)
    .sort((a, b) => a.date.localeCompare(b.date) || a.startsAt.localeCompare(b.startsAt))
  db.items = [...new Map(meals.flatMap((m) => m.items).map((item) => [item.id, item])).values()]
  for (const meal of meals) {
    db.meals.push({
      id: meal.id,
      date: meal.date,
      slot: meal.slot,
      itemIds: meal.itemIds,
      isSpecialDay: meal.isSpecialDay,
      specialDayLabel: meal.specialDayLabel,
      servings: meal.servings,
    })
    const names = meal.items.map((item) => item.name.toLowerCase()).join(' ')
    const changed = meal.items.length > 0 && random() < 0.24
    const oily = random() < 0.16
    const cold = /chapati|roti/.test(names) && random() < 0.24
    const shortage = random() < 0.09
    const hygiene = random() < 0.025
    const positive = /dosa|paneer|biryani|ice cream|sweet|gulab|donut/.test(names)
    const base =
      3.65 +
      (positive ? 0.3 : 0) +
      (random() - 0.5) * 0.8 -
      (changed ? 0.55 : 0) -
      (oily ? 0.6 : 0) -
      (cold ? 0.35 : 0) -
      (shortage ? 0.35 : 0) -
      (hygiene ? 0.8 : 0)
    const responders: string[] = []
    for (const student of students) {
      if (random() > student.participation) continue
      const stars = Math.max(
        1,
        Math.min(5, Math.round(base + student.preference + (random() - 0.5) * 2.3)),
      )
      const start = Date.parse(at(meal.date, times[meal.slot][0]))
      const end = Date.parse(at(meal.date, times[meal.slot][1]))
      const createdAt = new Date(
        start + Math.floor((end - start) * (0.2 + random() * 0.75)),
      ).toISOString()
      db.ratings.push({
        id: 'simulation-rating-' + meal.id + '-' + student.id,
        mealId: meal.id,
        userId: student.id,
        stars,
        liked: stars >= 4,
        createdAt,
        updatedAt: createdAt,
      })
      if (changed && random() < 0.4) responders.push(student.id)
      if (stars <= 3 && random() < 0.13) {
        const kind = oily
          ? 'oily'
          : cold
            ? 'cold'
            : shortage
              ? 'shortage'
              : hygiene
                ? 'hygiene'
                : changed
                  ? 'changed'
                  : 'taste'
        const category =
          kind === 'shortage'
            ? 'quantity'
            : kind === 'hygiene'
              ? 'hygiene'
              : kind === 'changed'
                ? 'other'
                : 'taste'
        const templates = complaintTemplates[kind]
        const text = templates[db.issues.length % templates.length]
        db.issues.push({
          category,
          text,
          id: 'simulation-issue-' + meal.id + '-' + student.id,
          mealId: meal.id,
          createdAt,
          status: 'open',
        })
      }
    }
    if (changed && responders.length) {
      const planned =
        meal.items.find((item) => item.category === 'Curry' || item.category === 'Main') ??
        meal.items[0]
      db.deviations.push({
        id: 'simulation-deviation-' + meal.id,
        mealId: meal.id,
        plannedItemId: planned.id,
        servedText: 'Different dish served (simulated)',
        reporters: responders,
      })
    }
  }
  return {
    db,
    dashboard: dashboardView(db, simulationFrom, simulationTo),
    participants: students.length,
    students: students.map(({ id, name, email, activity }) => ({ id, name, email, activity })),
    feedbackExamples: [...new Map(db.issues.map((issue) => [issue.text, issue])).values()]
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .slice(0, 10),
  }
}
