// The A1 mock data, moved to the server. Used only by seed.js.

const users = [
  { name: 'Ayesha Khan', email: 'customer@demo.pk', password: 'customer1', role: 'customer' },
  { name: 'Bilal Ahmed', email: 'manager@demo.pk', password: 'manager1', role: 'manager' },
  { name: 'Hamza Raza', email: 'hamza@demo.pk', password: 'customer2', role: 'customer' },
];

const menuItems = [
  { name: 'Chicken Tikka Bites', description: 'Charred boneless tikka with mint chutney', price: 650, category: 'Starters', isSpecial: true },
  { name: 'Dahi Bhallay', description: 'Lentil dumplings, spiced yoghurt and tamarind', price: 420, category: 'Starters' },
  { name: 'Vegetable Samosa (4)', description: 'Crisp pastry filled with spiced potato and peas', price: 300, category: 'Starters' },
  { name: 'Seekh Kebab', description: 'Minced beef skewers straight off the grill', price: 780, category: 'Starters', isAvailable: false },
  { name: 'Chicken Karahi (Half)', description: 'Tomato, ginger and green chilli, wok-cooked', price: 1450, category: 'Mains', isSpecial: true },
  { name: 'Mutton Biryani', description: 'Aged basmati with slow-cooked mutton and raita', price: 1100, category: 'Mains' },
  { name: 'Daal Makhni', description: 'Black lentils simmered overnight in butter', price: 720, category: 'Mains' },
  { name: 'Beef Nihari', description: 'Slow-braised shank with ginger and fresh naan', price: 1250, category: 'Mains' },
  { name: 'Grilled Fish', description: 'Lemon-pepper fillet with sautéed greens', price: 1650, category: 'Mains', isAvailable: false },
  { name: 'Gulab Jamun (3)', description: 'Warm milk dumplings in rose syrup', price: 350, category: 'Desserts' },
  { name: 'Kheer', description: 'Rice pudding with cardamom and pistachio', price: 380, category: 'Desserts', isSpecial: true },
  { name: 'Molten Chocolate Cake', description: 'Gooey centre with vanilla ice cream', price: 690, category: 'Desserts' },
  { name: 'Mint Margarita', description: 'Crushed mint, lemon and soda', price: 390, category: 'Drinks' },
  { name: 'Sweet Lassi', description: 'Churned yoghurt with a hint of rose', price: 320, category: 'Drinks' },
  { name: 'Doodh Patti Chai', description: 'Strong milk tea with cardamom', price: 180, category: 'Drinks', isSpecial: true },
  { name: 'Fresh Lime Soda', description: 'Sweet or salted, your choice', price: 250, category: 'Drinks' },
];

const tables = [
  { tableNumber: 'T1', seats: 2, area: 'Window' },
  { tableNumber: 'T2', seats: 4, area: 'Main hall' },
  { tableNumber: 'T3', seats: 4, area: 'Main hall' },
  { tableNumber: 'T4', seats: 6, area: 'Main hall' },
  { tableNumber: 'T5', seats: 8, area: 'Family room' },
  { tableNumber: 'T6', seats: 12, area: 'Private room' },
];

module.exports = { users, menuItems, tables };
