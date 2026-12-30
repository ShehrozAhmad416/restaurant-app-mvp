# Restaurant App — "Saffron Table"

React Native (Expo) app with a **Node.js + Express** server and a **MongoDB** database.
Customers browse the menu, book tables, order ahead and track their order. Managers handle orders, bookings and the menu, and **every phone now sees the same data**.

- **Assignment 1:** the frontend with mock data.
- **Assignment 2 (this version):** adds the `server/` folder and connects the app to it.

Theme colours: **sky blue, white and light green** (light and dark mode).

| Deliverable | Where |
|---|---|
| A1 SRS + UML | [`A1/SRS.pdf`](A1/SRS.pdf), [`A1/UML/`](A1/UML) |
| **A2 SRS v2** | [`A2/SRS_v2.pdf`](A2/SRS_v2.pdf) |
| **A2 diagrams** | [`A2/diagrams/`](A2/diagrams): sequence with server, deployment, order states |
| **Postman collection** | [`A2/restaurant-api.postman_collection.json`](A2/restaurant-api.postman_collection.json) (49 requests, 63 checks; last run: [`A2/newman-test-run.txt`](A2/newman-test-run.txt)) |
| Backend | [`server/`](server) |
| A1 demo video | **[add link]** |
| **A2 two-device video (≤ 4 min)** | **[add link]** |

---

## 1. Run the server (backend)

**You need:** Node.js 20 or 22 LTS, and a MongoDB database. Use either a free **MongoDB Atlas** cluster or **MongoDB Community Server + Compass** on your laptop.

```bash
cd server
npm install
cp .env.example .env        # Windows: copy .env.example .env
```

Fill in `server/.env`. **Never commit this file.** It is already in `.gitignore`.

```env
PORT=5000
MONGO_URI=mongodb+srv://<user>:<password>@<cluster>.mongodb.net/restaurant_app   # or mongodb://127.0.0.1:27017/restaurant_app
JWT_SECRET=<any long random string>
JWT_EXPIRES_IN=1d
```

On Atlas, also add your current IP under **Network Access**.

```bash
npm run seed   # empties the collections and loads the A1 data (3 users, 16 dishes, 6 tables, sample bookings + 1 order)
npm run dev    # starts the server with nodemon (or: npm start)
```

The terminal prints the address to use on your phone:

```
MongoDB connected (…/restaurant_app)
Server running on http://localhost:5000
  Phone / Expo Go: http://192.168.1.15:5000
  Android emulator: http://10.0.2.2:5000
```

Check it at `http://localhost:5000/api/health` (Postman) and at `http://<laptop-IP>:5000/api/health` in your phone's browser.

## 2. Run the app

1. **Set `BASE_URL`** in [`src/api/client.js`](src/api/client.js). This is the only place it is set.
   - **Phone with Expo Go:** your laptop's IP, e.g. `http://192.168.1.15:5000`. Both devices must be on the same Wi-Fi.
   - **Android emulator:** `http://10.0.2.2:5000`
   - **iOS simulator / web:** `http://localhost:5000`

   Instead of editing the file, you can put `EXPO_PUBLIC_API_URL=http://192.168.1.15:5000` in a `.env` file in the project root.
2. From the project root:
   ```bash
   npm install
   npx expo start      # scan the QR code with Expo Go, or press a (Android emulator) / i (iOS) / w (web)
   ```
3. Tests: `npm test` runs the 12 cart-reducer Jest tests.

## 3. Seeded logins

| Role | Email | Password |
|---|---|---|
| Customer | `customer@demo.pk` | `customer1` |
| Manager | `manager@demo.pk` | `manager1` |
| Customer (owns the demo bookings) | `hamza@demo.pk` | `customer2` |

Promo codes: `WELCOME10` (10%), `FEAST20` (20%). Passwords are stored as **bcrypt hashes**. The seed script uses `User.create`, so the `pre('save')` hook hashes them.

## 4. API endpoints

Access: **Public** needs no token. The others need the header `Authorization: Bearer <token>`.

| Method | Endpoint | Access | Request body | Response |
|---|---|---|---|---|
| POST | `/api/auth/login` | Public | email, password | 200 token + user · 401 |
| GET | `/api/menu` | Public | none (`?category=Mains&search=biryani`) | 200 list of menu items |
| POST | `/api/auth/register` | Public | name, email, password, role | 201 token + user · 400 · 409 email taken |
| GET | `/api/auth/me` | Logged-in | none | 200 user · 401 |
| GET | `/api/menu/:id` | Public | none | 200 item · 400 bad id · 404 |
| POST | `/api/menu` | Manager | name, price, category, description?, isSpecial?, isAvailable? | 201 · 400 · 401 · 403 |
| PUT | `/api/menu/:id` | Manager | any menu fields, e.g. `{ "price": 1200 }` | 200 · 400 · 401 · 403 · 404 |
| DELETE | `/api/menu/:id` | Manager | none | 200 · 400 · 401 · 403 · 404 |
| GET | `/api/tables` | Public | none | 200 tables |
| POST | `/api/promo/validate` | Public | code | 200 {code, discountPercent} · 400 |
| POST | `/api/orders` | Customer | items [{menuItem, quantity, note}], type, tableNumber / pickupTime, promoCode? | 201 order (server-calculated total) · 400 unavailable item |
| GET | `/api/orders/my` | Logged-in | none | 200 own orders |
| GET | `/api/orders` | Manager | none (`?status=`) | 200 all orders · 403 |
| PATCH | `/api/orders/:id/status` | Manager | status | 200 · 400 illegal change · 404 |
| GET | `/api/reservations/availability` | Public | none (`?date=YYYY-MM-DD&partySize=4`) | 200 slots with free table |
| POST | `/api/reservations` | Customer | date, timeSlot, partySize, phone, name?, table? | 201 · 400 · 409 already booked |
| GET | `/api/reservations/my` | Logged-in | none | 200 own bookings |
| GET | `/api/reservations` | Manager | none (`?status=&date=`) | 200 all bookings |
| PATCH | `/api/reservations/:id` | Manager | status: Accepted / Declined | 200 · 400 · 404 |
| PATCH | `/api/reservations/:id/cancel` | Customer (owner) | none | 200 · 400 · 403 |
| GET | `/api/health` | Public | none | 200 {status: "ok", time} |
| any | unknown URL | — | — | 404 "Route not found" |

**Business rules on the server:**
- Order totals use database prices; any total sent by the app is ignored.
- Unavailable items are rejected.
- Order status only moves forward (Pending → Preparing → Ready → Served), and an order can be cancelled only while it is Pending.
- A double-booked table returns 409.

**Postman:** import `A2/restaurant-api.postman_collection.json`, run `npm run seed`, then run the folders in order. The login requests save `customerToken` and `managerToken` for the later requests. Command line: `npx newman run A2/restaurant-api.postman_collection.json`.

## 5. Folder structure

```
restaurant-app-mvp/
├── App.js
├── A1/                         SRS.pdf, UML/
├── A2/                         SRS_v2.pdf, diagrams/, restaurant-api.postman_collection.json, screenshots/
├── server/                     ← A2 backend (its own package.json)
│   ├── server.js               express app: cors, json, routes, 404, error handler
│   ├── seed.js                 npm run seed
│   ├── .env.example            committed (no real values) — .env is git-ignored
│   ├── config/                 db.js (mongoose.connect), constants.js (rules, rates, promo codes)
│   ├── models/                 User, MenuItem, Table, Reservation, Order
│   ├── controllers/            auth, menu, order, reservation, table/promo
│   ├── routes/                 authRoutes, menuRoutes, orderRoutes, reservationRoutes, tableRoutes
│   ├── middleware/             auth.js (protect, managerOnly, customerOnly), validateObjectId, errorHandler
│   ├── utils/                  handleError (400/409/500 mapping), date helpers
│   └── data/seedData.js        the A1 mock data, used only by seed.js
└── src/
    ├── api/                    ← A2: client.js (BASE_URL + request helper), services.js (endpoint functions)
    ├── hooks/                  useApi (A2), useForm, useDebounce, useReservation
    ├── context/                AuthContext (token + AsyncStorage), CartContext, ThemeContext
    ├── reducers/               cartReducer
    ├── screens/  components/  navigation/  theme/  constants/  utils/
    └── data/                   categories.js (images), tables.js (time slots, roles)
```

**Removed in A2:**
- The mock files `src/data/menu.js`, `users.js`, `reservations.js` and `promoCodes.js`.
- `MenuContext`, `OrdersContext`, `ReservationsContext`, their reducers, and `usePersistedReducer`, which held the AsyncStorage code that saved menu, orders and bookings. The server keeps this data now.

## 6. What changed in the app (A2)

| Screen | Now uses | Notes |
|---|---|---|
| Login / Signup | `POST /api/auth/login`, `/register` | Token + user saved in AuthContext **and** AsyncStorage, so you stay logged in. Logout clears both. A 401 logs you out. |
| Menu | `useApi` → `GET /api/menu` | Loading, error + Retry and pull to refresh still work. Reloads when you return to the tab. |
| Cart | `POST /api/promo/validate` | |
| Order Summary | `useApi` → `GET /api/tables`, `POST /api/orders` | Server's message shown if an item became unavailable. |
| Order Tracking | `GET /api/orders/my` every **10 s** (`useEffect` + `setInterval`, cleared in cleanup) | The A1 fake timer is gone. |
| My Orders | `useApi` → `GET /api/orders/my` | |
| Reservation | `useReservation` → availability, create, my, cancel | A1 validation kept for quick feedback. Server returns 409 for a taken table. |
| Manager Dashboard | `useApi` for orders, bookings, menu | Every change calls a protected endpoint, then reloads. The Orders tab refreshes every 10 s. |

`useApi` is used in Menu, My Orders, Order Summary, Manager Dashboard and `useReservation`.

## 7. Screenshots (A2 two-device test)

These come from a two-browser run of the web build against the real server. The left column is the manager, the right is the customer. **Retake them on your phone and emulator for submission**, together with the Postman screenshots (Q2, Q4, Q5) and the Compass screenshot of `menuitems` (Q3).

| Manager changes price | Customer sees new price | Manager marks Ready | Customer sees Ready (polling) |
|---|---|---|---|
| ![](A2/screenshots/03_manager_price_changed.png) | ![](A2/screenshots/04_customer_sees_new_price.png) | ![](A2/screenshots/06_manager_marked_ready.png) | ![](A2/screenshots/07_customer_sees_ready.png) |

| Customer menu from API | Manager accepts booking | Customer sees Accepted | Disabled slot (server availability) |
|---|---|---|---|
| ![](A2/screenshots/01_customer_menu_from_api.png) | ![](A2/screenshots/09_manager_accepted.png) | ![](A2/screenshots/11_customer_booking_accepted.png) | ![](A2/screenshots/08_reserve_disabled_slot.png) |

A1 screenshots are in [`screenshots/`](screenshots).

## 8. Common errors

| Error | What to check |
|---|---|
| Network request failed | Use the laptop's IP instead of `localhost`. Both devices must be on the same Wi-Fi, and the server must be running. Allow port 5000 in the firewall. |
| MongoServerSelectionError | On Atlas, add your current IP in Network Access, and check the user and password in `MONGO_URI`. |
| `req.body` is undefined | `app.use(express.json())` must come before the routes (it does in `server.js`). |
| CORS error | `app.use(cors())` is in `server.js`. |
| 401 on every request | The header must be `Authorization: Bearer <token>`, with one space after Bearer. |
| Worked yesterday, not today | Your laptop's IP changed. Update `BASE_URL`. |

---

## 9. Written answers (A1)

### A1 Q4 — What happens if the filtering effect's dependency array is empty?
With `[]`, the filtering effect runs only once, right after the first render. At that moment `menuItems` is still the empty array (the 1.5-second "fetch" hasn't finished), so `filteredItems` is set to `[]` and never updated again. The menu would stay blank even after the data loads. Tapping a category chip would change `selectedCategory`, but the effect wouldn't re-run, so the list wouldn't change either. The dependency array tells React *when* to re-synchronise. Listing `selectedCategory` and `menuItems` makes the effect run after every change to either value, so the filtered list always matches the current data and chosen category. ESLint's `react-hooks/exhaustive-deps` rule warns about exactly this bug.

### A1 Q6 — Why context instead of prop drilling?
The logged-in user and the theme are needed by almost every screen, and those screens sit several levels deep inside nested stacks and tabs. Prop drilling would force every navigator and intermediate component to accept and forward `user` and `colors` props it never uses. Context lets any screen read them directly with `useAuth()` or `useTheme()`, and switching the theme updates the whole app at once. The custom hooks also throw a clear error if a screen is rendered outside its provider.
**Drawback:** every component that consumes a context re-renders whenever the context value changes. Toggling dark mode re-renders all themed components, even memoised ones. That's why the context value is wrapped in `useMemo` and the data is split into several small contexts instead of one big one.

### A1 Q7 — Cart reducer test cases

| # | Action | Initial state | Expected state |
|---|---|---|---|
| 1 | `ADD_ITEM` Biryani | `items: []` | `[Biryani ×1]` |
| 2 | `ADD_ITEM` Biryani | `[Biryani ×1]` | `[Biryani ×2]` |
| 3 | `ADD_ITEM` Seekh Kebab (unavailable) | `items: []` | unchanged (same object) |
| 4 | `INCREMENT` Chai | `[Chai ×2]` | `[Chai ×3]` |
| 5 | `DECREMENT` Chai | `[Chai ×1, Biryani ×2]` | `[Biryani ×2]` (Chai removed at 0) |
| 6 | `REMOVE_ITEM` Chai | `[Chai ×5]` | `[]` |
| 7 | `UPDATE_NOTE` Biryani "no onions" | `[Biryani note: ""]` | `[Biryani note: "no onions"]` |
| 8 | `APPLY_PROMO` {code: "feast20", 20%} (validated by server) | `promoCode: null, 0%` | `promoCode: "FEAST20", 20%` |
| 9 | `APPLY_PROMO` with no / invalid discount | `promoCode: null` | unchanged (rejected) |
| 10 | `REMOVE_PROMO` | `WELCOME10, 10%` | `promoCode: null, 0%` |
| 11 | `CLEAR_CART` | 2 items + WELCOME10 | `initialCartState` |
| 12 | `INCREMENT` / `UPDATE_NOTE` | any state | the previous state object is never mutated |

All 12 cases are automated in `__tests__/cartReducer.test.js` (bonus): run `npm test`.

**useReducer vs useState for the cart:** the cart has several related pieces of state (items, quantities, notes, promo code, discount) and eight different ways to change them. With `useState`, that logic would be spread across many setter calls in different screens and would be easy to get out of sync. `useReducer` keeps every transition in one pure function that is easy to read and unit-test, and screens just `dispatch` a named action. `useState` would have been enough for a simple list of item ids with no quantities, notes or promo codes, or for a single screen that owns all the logic.

### A1 Q8 — When NOT to use useMemo and useCallback
Don't use them by default. Each call costs memory and a dependency comparison on every render, and makes code harder to read. Skip `useMemo` for cheap calculations (adding two numbers, filtering a 10-item array) and for values that change on nearly every render anyway. Skip `useCallback` when the function is passed only to native elements such as `<Pressable>` or `<TextInput>`, or to children that are not wrapped in `React.memo`. A stable reference gains nothing there. Both are also pointless if the dependency list changes every render. Use them when you have measured a real problem: an expensive derived list (like the menu filter + search + sort), or a handler passed to a memoised child in a long `FlatList` (like `MenuItemCard`). Optimise after profiling, not before.

---

## 10. Suggested commit plan

**A1:** Q1 SRS → Q2 UML → Q3 login → Q4 menu → Q5 search/refs → Q6 context → Q7 cart reducer → Q8 memo → Q9 custom hooks → Q10 tracking + dashboard.

**A2:**
1. `A2 Q1: SRS_v2, API design, sequence + deployment diagrams`
2. `A2 Q2: express server with health route, 404 and error handler, .env.example`
3. `A2 Q3: mongoose models, db connection and seed script`
4. `A2 Q4: menu routes and controller with validation + Postman collection`
5. `A2 Q5: register/login with bcrypt + JWT, protect and managerOnly middleware`
6. `A2 Q6: api client, useApi hook, login/menu/dashboard use the server, remove mock files`
7. `A2 Q7: orders and reservations APIs, server-side rules, polling on tracking screen`
