# RVCE Mess App – Architecture

> Mobile-first web app (PWA) that lets RVCE hostellites rate meals, report issues, read announcements and vote, and gives mess authorities the data to plan the monthly menu.

---

## 1. Why this app exists

| Finding (survey of 80 hostellites) | Design consequence |
|---|---|
| Only ~20 people attend the monthly mess-menu meeting; 67.5% have never attended | Ratings and feedback must work **without attending** |
| 81% wanted to share feedback but couldn't (busy / didn't know) | Feedback must take **seconds**, on a phone |
| 55% say the mess often skips the menu (gobi instead of paneer) | A first-class **"menu not followed"** flag per meal |
| Top issues: poor taste (66%), repetitive food (66%), menu not followed (42.5%), hygiene (40%) | Structured issue categories + monthly report |
| 65% would *definitely* use a rating app | Ratings are the core loop |

**Core loop:** student rates today's meal → ratings and flags aggregate → authorities see a dashboard → monthly meeting uses data instead of 20 voices.

---

## 2. Users and roles

| Role | Who | Can do |
|---|---|---|
| `student` | RVCE hostellite (`@rvce.edu.in` login) | Rate and like/dislike meals, comment on issues, flag menu deviations, read announcements and menu, suggest dishes, mark favourites, vote in polls |
| `mess_admin` | Mess authority / warden | Manage menu and item costs, post announcements, run polls, view dashboards, budget and monthly report, update issue status |

---

## 3. Feature → module map

| Feature (from project brief) | Frontend module | Key entities |
|---|---|---|
| Like / dislike each day's meal | `features/meals` | `Rating` |
| Rate each meal out of 5 stars | `features/meals` | `Rating` |
| Comment on issues (e.g. housefly) | `features/issues` | `Issue` |
| Mark days when the menu was not followed | `features/deviations` | `MenuDeviation` |
| Important announcements (closures, special-day menus) | `features/announcements` | `Announcement` |
| Entire mess menu | `features/menu` | `Meal`, `MenuItem` |
| Cost of each item and daily budget planning | `features/admin/budget` | `MenuItem.cost`, `BudgetDay` |
| Suggestions (e.g. pani puri) | `features/suggestions` | `Suggestion`, `SuggestionVote` |
| #Favourite food | `features/favourites` | `Favourite` |
| Veg / non-veg headcount on special days | `features/polls` | `Poll`, `PollVote` |
| Monthly meeting input | `features/admin/reports` | `MonthlyReport` (computed) |
| Email login (RVCE) | `features/auth` | `User` |

---

## 4. System overview

```mermaid
flowchart LR
  subgraph Client["Browser / PWA (React + Vite)"]
    UI[Pages and components]
    RQ[TanStack Query cache]
    ST[Zustand: session and UI state]
    SW[Service worker: offline menu]
  end

  PROXY[Vercel API rewrite]

  subgraph API["Node API on Render"]
    AUTH[Auth: Google OIDC, rvce.edu.in only]
    REST[REST API /api/v1]
  end

  DB[(MongoDB)]

  UI --> RQ --> PROXY --> REST
  UI --> ST
  REST --> AUTH
  SW --> UI
  REST --> DB
  AUTH --> DB
```

The frontend uses the same typed API contract with the mock worker and the Node API. In API mode, Vite or Vercel forwards `/api/v1` to the backend so the session cookie stays on the frontend origin.

---

## 5. Tech stack

| Concern | Choice | Reason |
|---|---|---|
| Framework | React 18 + TypeScript | Type-safe, team familiarity |
| Build tool | Vite | Fast dev server and builds |
| Routing | React Router v6 (data router) | Nested layouts, route guards |
| Server state | TanStack Query v5 | Caching, optimistic updates, retries |
| Client state | Zustand | Small global state (session, theme) |
| Forms and validation | React Hook Form + Zod | Shared schemas with API types |
| Styling | Tailwind CSS + shadcn/ui (Radix) | Fast, accessible components |
| Charts | Recharts | Admin dashboards |
| Icons | lucide-react | Consistent icon set |
| Dates | date-fns | Small, tree-shakeable |
| Mock API | MSW + `@faker-js/faker` (seed only) | Develop without a backend |
| PWA | `vite-plugin-pwa` (Workbox) | Install to home screen, offline menu |
| Auth | `@react-oauth/google` and Google Auth Library | Verified RVCE Workspace identity and database-backed cookie sessions |
| Testing | Vitest, React Testing Library, Playwright | Unit, component and e2e |
| Quality | ESLint, Prettier, Husky + lint-staged | Consistent code |
| Hosting | Vercel and Render | Frontend and API deployments |
| Database | MongoDB | Menus, feedback, votes and sessions |

---

## 6. Frontend structure

```
src/
├─ app/
│  ├─ router.tsx            # route tree, guards
│  ├─ providers.tsx         # QueryClient, Auth, Theme, Toaster
│  └─ layouts/              # StudentLayout (bottom nav), AdminLayout (sidebar)
├─ features/
│  ├─ auth/                 # LoginPage, useSession, RequireAuth, RequireRole
│  ├─ meals/                # TodayPage, MealCard, StarRating, LikeDislike
│  ├─ menu/                 # FullMenuPage, WeekSwitcher, SpecialDayBadge
│  ├─ issues/               # IssueForm, IssueList
│  ├─ deviations/           # ReportDeviationSheet, DeviationBadge
│  ├─ announcements/        # AnnouncementsPage, AnnouncementBanner
│  ├─ suggestions/          # SuggestionsPage, SuggestionForm, VoteButton
│  ├─ favourites/           # FavouritesPage, FavouriteToggle
│  ├─ polls/                # PollCard, VegNonVegVote
│  └─ admin/
│     ├─ dashboard/         # ratings trend, top and bottom meals
│     ├─ menu-editor/       # create and edit meals, item costs
│     ├─ announcements/     # compose, schedule, pin
│     ├─ issues/            # triage with status
│     ├─ polls/             # create poll, live counts
│     ├─ budget/            # daily cost vs target
│     └─ reports/           # monthly meeting report, CSV and PDF export
├─ shared/
│  ├─ api/                  # http client, endpoints, query keys, DTO types
│  ├─ components/           # Button, Card, EmptyState, ErrorState, Skeleton
│  ├─ hooks/                # useMealWindow, useOnlineStatus
│  ├─ lib/                  # utils, formatters, constants
│  └─ schemas/              # Zod schemas (shared with forms)
├─ mocks/                   # MSW handlers, seed data (RVCE-style menu)
├─ styles/                  # tailwind.css, theme tokens
└─ main.tsx
```

**Conventions:** feature folders own their components, hooks and API calls; `shared/` has no feature imports; server data lives only in TanStack Query, never copied into Zustand.

---

## 7. Routes

| Path | Role | Screen |
|---|---|---|
| `/login` | public | RVCE Google sign-in for students and password sign-in for staff |
| `/` | student | **Today**: meal cards with stars, like/dislike, flag, issue; announcement banner; active poll |
| `/menu` | student | Full menu (week/month), special-day markers |
| `/meal/:mealId` | student | Meal detail: items, average rating, deviations, issues |
| `/announcements` | student | Announcements list, pinned first |
| `/suggestions` | student | Suggest a dish, upvote others |
| `/favourites` | student | `#favourite` items, mark or unmark |
| `/polls/:pollId` | student | Veg / non-veg vote |
| `/profile` | student | Name, hostel block, year, sign out |
| `/admin` | admin | Dashboard |
| `/admin/menu` | admin | Menu editor, item costs |
| `/admin/announcements` | admin | Post and schedule announcements |
| `/admin/issues` | admin | Issue triage |
| `/admin/polls` | admin | Create and monitor polls |
| `/admin/budget` | admin | Cost vs daily target |
| `/admin/reports/monthly` | admin | Monthly meeting report |

---

## 8. Data model

```mermaid
erDiagram
  USER ||--o{ RATING : gives
  USER ||--o{ ISSUE : raises
  USER ||--o{ SUGGESTION : posts
  USER ||--o{ FAVOURITE : marks
  USER ||--o{ POLL_VOTE : casts
  MEAL ||--o{ RATING : receives
  MEAL ||--o{ ISSUE : has
  MEAL ||--o{ MENU_DEVIATION : has
  MEAL }o--o{ MENU_ITEM : includes
  MENU_ITEM ||--o{ FAVOURITE : liked_as
  POLL ||--o{ POLL_VOTE : collects
  SUGGESTION ||--o{ SUGGESTION_VOTE : gets
```

| Entity | Fields |
|---|---|
| `User` | id, email, name, role (`student` / `mess_admin`), hostelBlock?, year? |
| `MenuItem` | id, name, isVeg, category, costPerServing |
| `Meal` | id, date, slot (`breakfast` / `lunch` / `snacks` / `dinner`), items[], isSpecialDay, specialDayLabel?, startsAt, endsAt |
| `Rating` | id, mealId, userId, stars (1–5), liked (boolean), createdAt, updatedAt |
| `Issue` | id, mealId?, userId, category (`hygiene` / `taste` / `quantity` / `repetitive` / `other`), text, photoUrl?, status (`open` / `acknowledged` / `resolved`), createdAt |
| `MenuDeviation` | id, mealId, plannedItemId, servedText, reportedBy[], confirmed (true once reports reach a threshold) |
| `Announcement` | id, title, body, type (`closure` / `special_menu` / `general`), startsAt, endsAt, pinned |
| `Suggestion` | id, userId, text, votes, status (`new` / `considered` / `added`) |
| `Favourite` | userId, itemId |
| `Poll` | id, date, slot, question, options (`veg` / `non_veg` / `skip`), closesAt |
| `PollVote` | pollId, userId, option |
| `BudgetDay` (computed) | date, targetBudget, plannedCost, perMealCost[] |

---

## 9. API contract (v1)

Base URL: `VITE_API_BASE_URL` (default `/api/v1`, served by MSW in development). JSON only, ISO-8601 dates.

| Method | Endpoint | Purpose |
|---|---|---|
| POST | `/auth/google` | Exchange Google ID token for a session; reject non-RVCE domain |
| POST | `/auth/staff` | Verify the configured staff email and password and issue an admin session |
| GET | `/me` | Current user |
| GET | `/meals?from=&to=` | Meals with items, average rating, deviation flag |
| GET | `/meals/:id` | Meal detail |
| PUT | `/meals/:id/rating` | Create or update my rating `{stars, liked}` |
| POST | `/meals/:id/issues` | Raise an issue |
| POST | `/meals/:id/deviations` | Report "menu not followed" `{plannedItemId, servedText}` |
| GET | `/announcements` | Active announcements |
| GET | `/suggestions` | List |
| POST | `/suggestions` | Create |
| POST | `/suggestions/:id/vote` | Upvote or remove vote |
| GET / PUT | `/favourites`, `/favourites/:itemId` | List, toggle |
| GET | `/polls/active` | Open polls |
| PUT | `/polls/:id/vote` | Cast or change vote |
| **Admin** | | |
| POST / PUT | `/admin/meals`, `/admin/meals/:id` | Menu editor |
| PUT | `/admin/items/:id` | Update item cost |
| POST | `/admin/announcements` | Create |
| PATCH | `/admin/issues/:id` | Change status |
| POST | `/admin/polls` | Create poll |
| GET | `/admin/dashboard?range=` | Aggregates for charts |
| GET | `/admin/budget?from=&to=` | Cost vs target |
| GET | `/admin/reports/monthly?month=YYYY-MM` | Monthly report data |

---

## 10. Business rules

1. **One rating per user per meal**, editable until the end of that day.
2. A meal can be rated **only after its `startsAt`** (stops pre-rating and fake ratings).
3. **Like/dislike** is the quick one-tap action; stars add detail. Either can exist alone.
4. A deviation becomes `confirmed` after **N independent reports** (N configurable, default 3).
5. Announcements show **between `startsAt` and `endsAt`**; `closure` and `special_menu` types render as a prominent banner on Today.
6. Polls accept votes **until `closesAt`**; a user can change their vote until then.
7. **Budget view:** `plannedCost = sum(item.cost × servings)`, compared against `targetBudget` per day, so one great lunch can be balanced against a lighter dinner.
8. **Student privacy:** issues and ratings are shown to admins **without names** by default (aggregate or anonymous). Make this a documented decision.

---

## 11. Auth flow

```mermaid
sequenceDiagram
  participant S as Student
  participant FE as React app
  participant G as Google OIDC
  participant BE as Backend
  S->>FE: Tap "Sign in with RVCE account"
  FE->>G: Google sign-in (hd = rvce.edu.in)
  G-->>FE: ID token
  FE->>BE: POST /auth/google {idToken}
  BE->>BE: Verify token, check email domain
  BE-->>FE: Session (httpOnly cookie) + user
  FE->>FE: Store user in session store, route by role
```

- The `hd` parameter only hints at the domain in the UI; **the backend must verify the email domain**.
- Route guards: `RequireAuth` (any logged-in user), `RequireRole('mess_admin')` for `/admin/*`.
- Prefer an **httpOnly cookie session** over tokens in `localStorage`.

---

## 12. State and data fetching

- **Server state:** TanStack Query with keys like `['meals', {from, to}]`, `['meal', id]`, `['announcements']`.
- **Optimistic updates** for rating, like, favourite and vote (roll back on error).
- **Client state (Zustand):** session user, theme, last-seen announcement ID.
- **Forms:** React Hook Form + Zod; the same schemas validate mock-API payloads.
- Every screen implements **loading (skeleton), empty, error (retry) and offline** states.

---

## 13. PWA and offline

- Installable on Android and iOS home screens (manifest and icons).
- **Cache-first** for the menu and static assets; **network-first** for ratings and announcements.
- Offline: view cached menu; ratings and flags are **queued** and synced when back online.
- Web Push (backend-dependent) for closure and special-menu announcements and "rate your lunch" reminders.

---

## 14. Design system

| Token | Value | Use |
|---|---|---|
| Primary (forest) | `#163B33` | Headers, primary buttons |
| Accent (orange) | `#FF8A3D` | Stars, highlights, calls to action |
| Surface tint | `#EAF4EF` | Cards and sections |
| Positive | `#2E9E6B` | Success, liked |
| Negative | `#D64545` | Dislike, issues, deviations |
| Text | `#222222` | Body |

Typography: Inter (UI), Cambria-style serif for large numbers and headings is optional. Minimum tap target 44px. Support light and dark mode. WCAG AA contrast.

---

## 15. Security and privacy

- Backend verifies Google ID token and **email domain**; client checks are UX only.
- Role checks on **every admin endpoint** (never only in the UI).
- Rate-limit writes (ratings, issues, suggestions); sanitise all text; limit photo size and type.
- No personal data in analytics; admin views are aggregated or anonymous by default.
- CSP and secure cookie flags (`httpOnly`, `secure`, `sameSite`).

---

## 16. Testing strategy

| Level | Tool | What |
|---|---|---|
| Unit | Vitest | Rules (rating window, deviation threshold, budget maths) |
| Component | React Testing Library | StarRating, MealCard, forms, guards |
| API contract | MSW + Zod | Responses match schemas |
| E2E | Playwright | Login → rate meal → flag deviation → admin sees it |
| Accessibility | axe (jest-axe, Playwright) | No critical violations |

---

## 17. Build, environments and deployment

- Env vars: `VITE_API_BASE_URL`, `VITE_GOOGLE_CLIENT_ID`, `VITE_ENABLE_MSW`, `VITE_ALLOWED_EMAIL_DOMAIN`.
- Scripts: `dev`, `build`, `preview`, `lint`, `typecheck`, `test`, `test:e2e`.
- CI (GitHub Actions): install → lint → typecheck → test → build; preview deploy per PR.
- Hosting: Vercel for the frontend and Render for the API. See [backend setup](backend/README.md) for deployment variables.

---

## 18. Roadmap

| Phase | Scope |
|---|---|
| **MVP** | Login, Today (stars + like/dislike), full menu, announcements, issues, deviations |
| **V1** | Suggestions, favourites, veg/non-veg polls, admin dashboard and menu editor |
| **V2** | Budget planner, monthly report export, push notifications, offline queue |
| **Later** | Item-level ratings, Hindi/Kannada UI, nutrition info |

---

## 19. Open decisions

- Whether issue authors are anonymous to authorities.
- Photo upload for issues (storage and moderation).
- Who owns menu and cost data entry on the mess side.
