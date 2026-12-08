import type { z } from 'zod'
import {
  type Announcement,
  type Issue,
  type MenuItem,
  type Poll,
  type PollOption,
  type Slot,
  type User,
  mealInput,
  ratingSchema,
  slots,
  pollOptions,
} from '../shared/api/schema'
import { at, shift, times, today } from '../shared/lib/dates'
export type StoredMeal = z.infer<typeof mealInput> & { id: string }
export type StoredPoll = Omit<Poll, 'myVote' | 'counts'> & { base: Poll['counts'] }
export type Database = ReturnType<typeof seed>
export const student: User = {
  id: 'student',
  email: 'student@rvce.edu.in',
  name: 'Samarth Prabhu',
  role: 'student',
  hostelBlock: 'Krishna Hostel',
  year: 2,
}
export const admin: User = {
  id: 'admin',
  email: 'admin@rvce.edu.in',
  name: 'Mess Administrator',
  role: 'mess_admin',
}
const catalogue: [string, string, number, boolean?][] = [
  ['Masala Dosa', 'Main', 20],
  ['Coconut Chutney', 'Side', 5],
  ['Sambar', 'Side', 8],
  ['Tea / Coffee', 'Beverage', 7],
  ['Idli', 'Main', 14],
  ['Vegetable Upma', 'Main', 15],
  ['Poha', 'Main', 14],
  ['Medu Vada', 'Side', 10],
  ['Lemon Rice', 'Main', 18],
  ['Poori & Sagu', 'Main', 22],
  ['Set Dosa', 'Main', 18],
  ['Paneer Butter Masala', 'Curry', 32],
  ['Steamed Rice', 'Main', 10],
  ['Dal Tadka', 'Curry', 10],
  ['Roti', 'Bread', 7],
  ['Curd', 'Side', 6],
  ['Gobi Manchurian', 'Side', 19],
  ['Mixed Vegetable Curry', 'Curry', 18],
  ['Rajma Masala', 'Curry', 18],
  ['Rasam', 'Side', 5],
  ['Chana Masala', 'Curry', 17],
  ['Beans Palya', 'Side', 11],
  ['Vegetable Pulao', 'Main', 22],
  ['Salad', 'Side', 5],
  ['Vegetable Puff', 'Snack', 13],
  ['Samosa', 'Snack', 12],
  ['Bajji', 'Snack', 11],
  ['Bhel Puri', 'Snack', 13],
  ['Bread Pakora', 'Snack', 13],
  ['Banana', 'Fruit', 6],
  ['Veg Sandwich', 'Snack', 16],
  ['Chicken Curry', 'Curry', 42, false],
  ['Jeera Rice', 'Main', 15],
  ['Veg Biryani', 'Main', 29],
  ['Raita', 'Side', 8],
  ['Gulab Jamun', 'Dessert', 12],
  ['Egg Masala', 'Curry', 24, false],
  ['Dal Fry', 'Curry', 11],
  ['Kheer', 'Dessert', 13],
]
export function seed() {
  const day = today()
  const daysToSunday = (7 - new Date(day + 'T12:00:00Z').getUTCDay()) % 7 || 7
  const specialDinner = shift(day, daysToSunday)
  const items: MenuItem[] = catalogue.map(([name, category, costPerServing, isVeg = true], i) => ({
    id: 'item-' + i,
    name,
    category,
    costPerServing,
    isVeg,
  }))
  const offsets: Record<Slot, number[][]> = {
    breakfast: [
      [0, 1, 2, 3],
      [4, 7, 2, 3],
      [5, 1, 29, 3],
      [6, 29, 3],
      [8, 1, 3],
      [9, 2, 3],
      [10, 1, 2, 3],
    ],
    lunch: [
      [11, 12, 13, 14, 15],
      [18, 12, 14, 23, 15],
      [16, 12, 19, 14, 15],
      [20, 22, 14, 15],
      [17, 12, 2, 21, 15],
      [11, 32, 14, 23, 15],
      [31, 12, 2, 14, 15],
    ],
    snacks: [
      [24, 3],
      [25, 3],
      [26, 3],
      [27, 3],
      [28, 3],
      [29, 3],
      [30, 3],
    ],
    dinner: [
      [31, 32, 14, 34],
      [17, 12, 37, 14],
      [36, 12, 19, 14],
      [33, 34, 35],
      [20, 12, 21, 14],
      [18, 32, 14, 23],
      [11, 33, 34, 38],
    ],
  }
  const meals: StoredMeal[] = []
  for (let offset = -35; offset <= 40; offset++) {
    const date = shift(day, offset)
    slots.forEach((slot, index) => {
      const special = offset === daysToSunday || offset === 12 || offset === -7
      const menu =
        special && slot === 'dinner'
          ? [33, 31, 34, 35]
          : offset === 0 && slot === 'dinner'
            ? [31, 32, 14, 34]
            : offset === 0 && slot === 'lunch'
              ? [11, 12, 13, 14, 15]
              : offsets[slot][(((offset + index) % 7) + 7) % 7]
      meals.push({
        id: date + '-' + slot,
        date,
        slot,
        itemIds: menu.map((x) => 'item-' + x),
        isSpecialDay: special,
        specialDayLabel: special ? 'Special dining' : '',
        servings: index === 1 ? 180 : index === 3 ? 165 : 135,
      })
    })
  }
  type Rating = z.infer<typeof ratingSchema>
  const ratings: Rating[] = []
  for (let offset = -20; offset < 0; offset++) {
    const date = shift(day, offset)
    for (let j = 0; j < 6; j++) {
      const slot = slots[(j - offset) % 4]
      const createdAt = at(date, times[slot][0])
      const stars = j === 5 ? 3 : 3 + (Math.abs(offset + j) % 3)
      ratings.push({
        id: 'rating' + offset + '-' + j,
        mealId: date + '-' + slot,
        userId: 'peer-' + j,
        stars,
        liked: stars >= 4,
        createdAt,
        updatedAt: createdAt,
      })
    }
  }
  const announcements: Announcement[] = [
    {
      id: 'announce-1',
      title: 'Sunday special dinner',
      body: 'A special biryani dinner is on the menu this weekend. Let us know your meal preference in the poll.',
      type: 'special_menu',
      startsAt: at(shift(day, -1), '07:00'),
      endsAt: at(specialDinner, '22:00'),
      pinned: true,
    },
    {
      id: 'announce-2',
      title: 'Monthly menu meeting',
      body: 'The next menu review is coming up. Submit your dish suggestions so they can be included in the discussion.',
      type: 'general',
      startsAt: at(shift(day, -3), '07:00'),
      endsAt: at(shift(day, 14), '22:00'),
      pinned: false,
    },
  ]
  const issues: Issue[] = [
    {
      id: 'issue-1',
      mealId: shift(day, -2) + '-lunch',
      category: 'quantity',
      text: 'Curd ran out during the second half of lunch.',
      status: 'acknowledged',
      createdAt: at(shift(day, -2), '14:00'),
    },
    {
      id: 'issue-2',
      mealId: shift(day, -1) + '-lunch',
      category: 'hygiene',
      text: 'A few plates near the serving counter needed another rinse.',
      status: 'open',
      createdAt: at(shift(day, -1), '14:00'),
    },
    {
      id: 'issue-3',
      mealId: shift(day, -4) + '-dinner',
      category: 'taste',
      text: 'The rasam was saltier than usual.',
      status: 'resolved',
      createdAt: at(shift(day, -4), '20:00'),
    },
  ]
  const deviations = [
    {
      id: 'dev-1',
      mealId: shift(day, -7) + '-dinner',
      plannedItemId: 'item-31',
      servedText: 'Paneer curry',
      reporters: ['peer-1', 'peer-2', 'peer-3'],
    },
  ]
  const suggestions: {
    id: string
    text: string
    voters: string[]
    status: 'new' | 'considered' | 'added'
  }[] = [
    {
      id: 'suggest-1',
      text: 'Pani puri for Saturday evening snacks',
      voters: Array.from({ length: 24 }, (_, i) => 'peer-' + i),
      status: 'considered',
    },
    {
      id: 'suggest-2',
      text: 'Bisibele bath with boondi',
      voters: ['peer-1', 'peer-2', 'peer-3', 'peer-4', 'peer-5', 'peer-6', 'peer-7'],
      status: 'new',
    },
    {
      id: 'suggest-3',
      text: 'Masala dosa with extra chutney',
      voters: ['peer-3', 'peer-4', 'peer-5'],
      status: 'added',
    },
  ]
  const polls: StoredPoll[] = [
    {
      id: 'poll-1',
      date: specialDinner,
      slot: 'dinner',
      question: 'What would you prefer for the special dinner?',
      closesAt: at(shift(specialDinner, -1), '21:00'),
      options: [...pollOptions],
      base: { veg: 24, non_veg: 37, skip: 2 },
    },
  ]
  const votes: { pollId: string; userId: string; option: PollOption }[] = []
  const favourites = [
    { userId: 'peer-1', itemId: 'item-0' },
    { userId: 'peer-2', itemId: 'item-11' },
  ]
  return {
    meals,
    items,
    ratings,
    announcements,
    issues,
    deviations,
    suggestions,
    polls,
    votes,
    favourites,
  }
}
const dataKey = 'mess-demo-v4'
export const database = (): Database => {
  const value = localStorage.getItem(dataKey)
  if (value) return JSON.parse(value) as Database
  const db = seed()
  save(db)
  return db
}
export const save = (db: Database) => localStorage.setItem(dataKey, JSON.stringify(db))
