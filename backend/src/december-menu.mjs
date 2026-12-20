// The December 2026 RVCE Boys Hostel menu supplied by the project owner.
// Each tuple is a dish as printed, category and estimated bulk cost (INR per serving).
// Slash-separated alternatives are treated as one estimated portion, not two.
const d = (name, cost, category = 'Main') => ({ name, costPerServing: cost, category, isVeg: true })
const tea = d('Coffee / Milk', 8, 'Beverage'),
  teaCoffee = d('Tea / Coffee', 7, 'Beverage')
const salad = d('Green Salad', 5, 'Side'),
  chapati = d('Chapati', 6, 'Bread'),
  rice = d('White Rice', 9),
  rasamPapad = d('Rasam / Papad', 5, 'Side'),
  riceCurd = d('White Rice / Curd', 9),
  curdRice = d('Curd Rice / White Rice', 10),
  buttermilkRice = d('Butter Milk / White Rice', 9),
  rasamCurd = d('Rasam / Curd', 6, 'Side'),
  dal = d('Dal Tadka', 12, 'Curry'),
  channaDal = d('Channa Dal Tadka', 12, 'Curry'),
  chutneySambar = d('Chutney / Sambar', 7, 'Side'),
  poori = d('Poori', 12),
  chutney = d('Chutney', 4, 'Side')
export const decemberMenu = [
  // Monday
  [
    [d('Sprouts', 7, 'Side'), d('Idly / Vada', 14), chutneySambar, tea],
    [
      salad,
      chapati,
      d('Aloo Gobi Dry Subzi', 13, 'Curry'),
      channaDal,
      d('Plain Rasam / Papad', 5, 'Side'),
      buttermilkRice,
    ],
    [d('Chocolate Donut', 14, 'Snack'), teaCoffee],
    [
      chapati,
      d('Fry Bhindi Dry', 14, 'Curry'),
      d('Dal Tadka / Rasam', 10, 'Curry'),
      d('Puliyogare', 15),
      riceCurd,
      d('Gulab Jamun', 10, 'Dessert'),
    ],
  ],
  // Tuesday
  [
    [
      d('Banana Cornflakes', 15),
      d('Methi Paratha', 12, 'Bread'),
      d('Aloo Pallya', 9, 'Side'),
      d('Red Chutney', 4, 'Side'),
      tea,
    ],
    [
      salad,
      d('Kadai Vegetable', 15, 'Curry'),
      d('Kadi Pakodi', 13, 'Curry'),
      d('Lemon Rasam / Papad', 5, 'Side'),
      curdRice,
    ],
    [d('Veg Spring Roll', 15, 'Snack'), teaCoffee],
    [
      chapati,
      d('Paneer Burzi', 23, 'Curry'),
      dal,
      d('Veg Soyabean Pulao', 17),
      rasamCurd,
      d('Steamed Rice', 9),
      d('Ice Cream', 12, 'Dessert'),
    ],
  ],
  // Wednesday
  [
    [d('Bread Jam', 10), poori, d('Saagu', 10, 'Curry'), chutney, tea],
    [
      salad,
      chapati,
      d('Chole Masala', 15, 'Curry'),
      d('Pumpkin Sambar', 10, 'Curry'),
      rasamPapad,
      buttermilkRice,
    ],
    [d('Onion Bonda', 12, 'Snack'), d('Lemon Tea', 5, 'Beverage'), d('Coffee', 7, 'Beverage')],
    [
      chapati,
      d('Soya Bean Subzi', 14, 'Curry'),
      d('Masoor Dal Tadka', 12, 'Curry'),
      d('Lemon Rice & Chutney', 17),
      rasamCurd,
      rice,
      d('Rasmalai', 16, 'Dessert'),
    ],
  ],
  // Thursday
  [
    [
      d('Fresh Cut Fruits', 14, 'Fruit'),
      d('Set Dosa', 14),
      d('Coconut Chutney', 5, 'Side'),
      d('Veg Saagu', 10, 'Curry'),
      tea,
    ],
    [
      salad,
      chapati,
      d('Karamani Subzi', 13, 'Curry'),
      d('Tomato Rasam', 5, 'Side'),
      d('Masala Papad', 5, 'Side'),
      curdRice,
    ],
    [d('Peanut Masala', 11, 'Snack'), d('Tea / Milk', 7, 'Beverage')],
    [
      chapati,
      d('Gobi Manchurian', 17, 'Curry'),
      channaDal,
      d('Corn Pulao', 17),
      rasamCurd,
      d('White Rice / Ice Cream', 11),
    ],
  ],
  // Friday
  [
    [d('Bread Butter', 10), d('Rava Idly', 13), chutneySambar, tea],
    [
      d('Kosambari', 6, 'Side'),
      chapati,
      d('Black Channa Palya', 12, 'Curry'),
      d('Drumstick Sambar', 11, 'Curry'),
      rasamPapad,
      buttermilkRice,
    ],
    [d('Samosa', 12, 'Snack'), d('Badam Milk', 12, 'Beverage'), d('Coffee', 7, 'Beverage')],
    [
      chapati,
      d('Kadai Paneer', 25, 'Curry'),
      d('Veg Biryani', 19),
      rasamCurd,
      d('Bengali Sweet', 12, 'Dessert'),
    ],
  ],
  // Saturday
  [
    [
      d('Cornflakes', 12),
      poori,
      d('Onion Slice', 3, 'Side'),
      d('Chana Masala', 13, 'Curry'),
      chutney,
      tea,
    ],
    [salad, d('Green Moong Subzi', 13, 'Curry'), dal, rasamPapad, curdRice],
    [d('Pav Baaji', 17, 'Snack'), teaCoffee],
    [
      chapati,
      d('Bisibele Bath', 17),
      d('Mixer', 6, 'Side'),
      channaDal,
      rasamCurd,
      rice,
      d('Carrot Halwa', 13, 'Dessert'),
    ],
  ],
  // Sunday
  [
    [d('Masala Dosa', 18), d('Aloo Palya', 9, 'Side'), chutneySambar, tea],
    [
      salad,
      d('Methi Paratha', 12, 'Bread'),
      d('Paneer Butter Masala', 25, 'Curry'),
      d('Vegetable Biryani', 19),
      d('Lemon Rasam / Papad', 5, 'Side'),
      rice,
      d('Chocolate / Cone', 12, 'Dessert'),
    ],
    [d('Biscuits Bourbon', 9, 'Snack'), d('Tea', 5, 'Beverage')],
    [chapati, d('Rajma Curry', 14, 'Curry'), dal, d('Rice Bath', 16), riceCurd],
  ],
]
