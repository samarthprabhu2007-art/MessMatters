import type { Slot } from '../../shared/api/schema'

// Fixed December snapshot. Counts are ordered from one to five stars.
// No names, email addresses or account identifiers are needed to display this history.
type Counts = [number, number, number, number, number]
type Entry = [date: string, slot: Slot, dishes: string, counts: Counts, feedback?: string]

const entries: Entry[] = [
  [
    '2026-12-16',
    'breakfast',
    'Bread Jam · Poori · Saagu · Chutney · Coffee / Milk',
    [1, 1, 3, 1, 1],
  ],
  [
    '2026-12-16',
    'lunch',
    'Green Salad · Chapati · Chole Masala · Pumpkin Sambar · Rasam / Papad · Butter Milk / White Rice',
    [1, 1, 6, 6, 0],
    'Chole masala needed a little more salt.',
  ],
  ['2026-12-16', 'snacks', 'Onion Bonda · Lemon Tea · Coffee', [0, 3, 2, 0, 0]],
  [
    '2026-12-16',
    'dinner',
    'Chapati · Soya Bean Subzi · Masoor Dal Tadka · Lemon Rice & Chutney · Rasam / Curd · White Rice · Rasmalai',
    [0, 2, 4, 2, 0],
  ],
  [
    '2026-12-17',
    'breakfast',
    'Fresh Cut Fruits · Set Dosa · Coconut Chutney · Veg Saagu · Coffee / Milk',
    [0, 1, 3, 2, 0],
  ],
  [
    '2026-12-17',
    'lunch',
    'Green Salad · Chapati · Karamani Subzi · Tomato Rasam · Masala Papad · Curd Rice / White Rice',
    [0, 2, 1, 3, 1],
  ],
  [
    '2026-12-17',
    'snacks',
    'Peanut Masala · Tea / Milk',
    [1, 0, 2, 3, 0],
    'Could we have a larger portion of peanut masala?',
  ],
  [
    '2026-12-17',
    'dinner',
    'Chapati · Gobi Manchurian · Channa Dal Tadka · Corn Pulao · Rasam / Curd · White Rice / Ice Cream',
    [0, 3, 2, 3, 2],
  ],
  [
    '2026-12-18',
    'breakfast',
    'Bread Butter · Rava Idly · Chutney / Sambar · Coffee / Milk',
    [3, 2, 1, 3, 0],
    'The rava idly was dry by the second serving.',
  ],
  [
    '2026-12-18',
    'lunch',
    'Kosambari · Chapati · Black Channa Palya · Drumstick Sambar · Rasam / Papad · Butter Milk / White Rice',
    [1, 5, 4, 0, 0],
  ],
  ['2026-12-18', 'snacks', 'Samosa · Badam Milk · Coffee', [0, 1, 1, 1, 1]],
  [
    '2026-12-18',
    'dinner',
    'Chapati · Kadai Paneer · Veg Biryani · Rasam / Curd · Bengali Sweet',
    [0, 0, 4, 4, 2],
  ],
  [
    '2026-12-19',
    'breakfast',
    'Cornflakes · Poori · Onion Slice · Chana Masala · Chutney · Coffee / Milk',
    [0, 0, 3, 1, 0],
  ],
  [
    '2026-12-19',
    'lunch',
    'Green Salad · Green Moong Subzi · Dal Tadka · Rasam / Papad · Curd Rice / White Rice',
    [1, 4, 2, 0, 0],
    'Can we rotate the green moong subzi on Saturdays?',
  ],
  ['2026-12-19', 'snacks', 'Pav Baaji · Tea / Coffee', [0, 0, 4, 0, 2]],
  [
    '2026-12-19',
    'dinner',
    'Chapati · Bisibele Bath · Mixer · Channa Dal Tadka · Rasam / Curd · White Rice · Carrot Halwa',
    [0, 3, 2, 1, 0],
  ],
  [
    '2026-12-20',
    'breakfast',
    'Masala Dosa · Aloo Palya · Chutney / Sambar · Coffee / Milk',
    [0, 0, 5, 3, 0],
  ],
  [
    '2026-12-20',
    'lunch',
    'Green Salad · Methi Paratha · Paneer Butter Masala · Vegetable Biryani · Lemon Rasam / Papad · White Rice · Chocolate / Cone',
    [0, 0, 2, 1, 1],
  ],
  [
    '2026-12-20',
    'snacks',
    'Biscuits Bourbon · Tea',
    [0, 0, 3, 0, 0],
    'One more biscuit with tea would help.',
  ],
  [
    '2026-12-20',
    'dinner',
    'Chapati · Rajma Curry · Dal Tadka · Rice Bath · White Rice / Curd',
    [0, 3, 2, 2, 0],
  ],
  [
    '2026-12-21',
    'breakfast',
    'Sprouts · Idly / Vada · Chutney / Sambar · Coffee / Milk',
    [0, 0, 2, 3, 0],
  ],
  [
    '2026-12-21',
    'lunch',
    'Green Salad · Chapati · Aloo Gobi Dry Subzi · Channa Dal Tadka · Plain Rasam / Papad · Butter Milk / White Rice',
    [1, 2, 2, 1, 0],
    'Aloo gobi was quite oily today.',
  ],
  ['2026-12-21', 'snacks', 'Chocolate Donut · Tea / Coffee', [0, 1, 4, 1, 2]],
  [
    '2026-12-21',
    'dinner',
    'Chapati · Fry Bhindi Dry · Dal Tadka / Rasam · Puliyogare · White Rice / Curd · Gulab Jamun',
    [0, 2, 5, 1, 0],
  ],
  [
    '2026-12-22',
    'breakfast',
    'Banana Cornflakes · Methi Paratha · Aloo Pallya · Red Chutney · Coffee / Milk',
    [0, 1, 4, 1, 0],
  ],
  [
    '2026-12-22',
    'lunch',
    'Green Salad · Kadai Vegetable · Kadi Pakodi · Lemon Rasam / Papad · Curd Rice / White Rice',
    [1, 2, 3, 0, 2],
    'Kadi pakodi was a bit too sour.',
  ],
  ['2026-12-22', 'snacks', 'Veg Spring Roll · Tea / Coffee', [0, 0, 3, 3, 1]],
  [
    '2026-12-22',
    'dinner',
    'Chapati · Paneer Burzi · Dal Tadka · Veg Soyabean Pulao · Rasam / Curd · Steamed Rice · Ice Cream',
    [0, 1, 5, 3, 1],
  ],
  [
    '2026-12-23',
    'breakfast',
    'Bread Jam · Poori · Saagu · Chutney · Coffee / Milk',
    [0, 1, 4, 3, 0],
  ],
  [
    '2026-12-23',
    'lunch',
    'Green Salad · Chapati · Chole Masala · Pumpkin Sambar · Rasam / Papad · Butter Milk / White Rice',
    [1, 1, 2, 3, 0],
  ],
  [
    '2026-12-23',
    'snacks',
    'Onion Bonda · Lemon Tea · Coffee',
    [0, 1, 1, 0, 0],
    'Could the lemon tea be served separately from the coffee queue?',
  ],
  [
    '2026-12-23',
    'dinner',
    'Chapati · Soya Bean Subzi · Masoor Dal Tadka · Lemon Rice & Chutney · Rasam / Curd · White Rice · Rasmalai',
    [0, 1, 5, 3, 1],
  ],
  [
    '2026-12-24',
    'breakfast',
    'Fresh Cut Fruits · Set Dosa · Coconut Chutney · Veg Saagu · Coffee / Milk',
    [0, 0, 5, 1, 3],
  ],
  [
    '2026-12-24',
    'lunch',
    'Green Salad · Chapati · Karamani Subzi · Tomato Rasam · Masala Papad · Curd Rice / White Rice',
    [0, 3, 6, 1, 0],
    'We ran out of masala papad at the end of lunch.',
  ],
  ['2026-12-24', 'snacks', 'Peanut Masala · Tea / Milk', [0, 2, 0, 3, 0]],
  [
    '2026-12-24',
    'dinner',
    'Chapati · Gobi Manchurian · Channa Dal Tadka · Corn Pulao · Rasam / Curd · White Rice / Ice Cream',
    [0, 0, 0, 5, 3],
  ],
  [
    '2026-12-25',
    'breakfast',
    'Bread Butter · Rava Idly · Chutney / Sambar · Coffee / Milk',
    [0, 3, 1, 0, 0],
  ],
  [
    '2026-12-25',
    'lunch',
    'Kosambari · Chapati · Black Channa Palya · Drumstick Sambar · Rasam / Papad · Butter Milk / White Rice',
    [1, 3, 0, 0, 0],
  ],
  [
    '2026-12-25',
    'snacks',
    'Samosa · Badam Milk · Coffee',
    [1, 0, 0, 2, 0],
    'Please serve the samosas a little warmer.',
  ],
  [
    '2026-12-25',
    'dinner',
    'Chapati · Kadai Paneer · Veg Biryani · Rasam / Curd · Bengali Sweet',
    [0, 1, 1, 2, 3],
  ],
  [
    '2026-12-26',
    'breakfast',
    'Cornflakes · Poori · Onion Slice · Chana Masala · Chutney · Coffee / Milk',
    [0, 1, 0, 0, 2],
  ],
  [
    '2026-12-26',
    'lunch',
    'Green Salad · Green Moong Subzi · Dal Tadka · Rasam / Papad · Curd Rice / White Rice',
    [1, 4, 2, 1, 0],
  ],
  ['2026-12-26', 'snacks', 'Pav Baaji · Tea / Coffee', [0, 0, 2, 1, 0]],
  [
    '2026-12-26',
    'dinner',
    'Chapati · Bisibele Bath · Mixer · Channa Dal Tadka · Rasam / Curd · White Rice · Carrot Halwa',
    [0, 0, 7, 0, 2],
    'Could the mixer be kept on the side for bisibele bath?',
  ],
  [
    '2026-12-27',
    'breakfast',
    'Masala Dosa · Aloo Palya · Chutney / Sambar · Coffee / Milk',
    [0, 0, 1, 1, 3],
  ],
  [
    '2026-12-27',
    'lunch',
    'Green Salad · Methi Paratha · Paneer Butter Masala · Vegetable Biryani · Lemon Rasam / Papad · White Rice · Chocolate / Cone',
    [0, 0, 2, 1, 0],
  ],
  ['2026-12-27', 'snacks', 'Biscuits Bourbon · Tea', [3, 0, 1, 0, 0]],
  [
    '2026-12-27',
    'dinner',
    'Chapati · Rajma Curry · Dal Tadka · Rice Bath · White Rice / Curd',
    [0, 2, 1, 3, 0],
    'Can we alternate rajma with a different curry next Sunday?',
  ],
  [
    '2026-12-28',
    'breakfast',
    'Sprouts · Idly / Vada · Chutney / Sambar · Coffee / Milk',
    [0, 3, 2, 0, 1],
  ],
  [
    '2026-12-28',
    'lunch',
    'Green Salad · Chapati · Aloo Gobi Dry Subzi · Channa Dal Tadka · Plain Rasam / Papad · Butter Milk / White Rice',
    [2, 1, 5, 1, 0],
    'Please keep some extra chapatis for the second batch.',
  ],
  ['2026-12-28', 'snacks', 'Chocolate Donut · Tea / Coffee', [0, 0, 2, 2, 0]],
  [
    '2026-12-28',
    'dinner',
    'Chapati · Fry Bhindi Dry · Dal Tadka / Rasam · Puliyogare · White Rice / Curd · Gulab Jamun',
    [0, 2, 8, 0, 1],
  ],
  [
    '2026-12-29',
    'breakfast',
    'Banana Cornflakes · Methi Paratha · Aloo Pallya · Red Chutney · Coffee / Milk',
    [0, 4, 2, 0, 0],
    'The methi paratha was a little tough.',
  ],
  [
    '2026-12-29',
    'lunch',
    'Green Salad · Kadai Vegetable · Kadi Pakodi · Lemon Rasam / Papad · Curd Rice / White Rice',
    [0, 1, 5, 2, 0],
  ],
  [
    '2026-12-29',
    'snacks',
    'Veg Spring Roll · Tea / Coffee',
    [0, 1, 2, 2, 1],
    'A separate line for tea would make snack time quicker.',
  ],
  [
    '2026-12-29',
    'dinner',
    'Chapati · Paneer Burzi · Dal Tadka · Veg Soyabean Pulao · Rasam / Curd · Steamed Rice · Ice Cream',
    [0, 0, 2, 5, 0],
  ],
]

export function summarize(meals: { counts: Counts }[]) {
  let count = 0
  let stars = 0
  for (const { counts } of meals) {
    counts.forEach((n, i) => {
      count += n
      stars += n * (i + 1)
    })
  }
  return { count, average: count ? stars / count : 0 }
}

export const historyMeals = entries.map(([date, slot, dishes, counts, feedback]) => ({
  date,
  slot,
  dishes,
  counts,
  feedback,
  ...summarize([{ counts }]),
}))

export const historyDays = [...new Set(historyMeals.map((m) => m.date))].map((date) => {
  const meals = historyMeals.filter((m) => m.date === date)
  return { date, meals, ...summarize(meals) }
})
