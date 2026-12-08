# Prompt: Build the complete frontend of the RVCE Mess App

> Paste everything below the line into Claude Code (or Cursor / Copilot agent). Put `ARCHITECTURE.md` in the repo root first, because the prompt refers to it.

---

## Role

You are a senior frontend engineer. Build the **complete, production-quality frontend** of the **RVCE Mess App**, a mobile-first PWA for RVCE (Bangalore) hostellites and mess authorities. Read `ARCHITECTURE.md` first. It is the source of truth for structure, routes, data model, API contract and business rules. If something is unclear, make a sensible assumption, note it in `docs/ASSUMPTIONS.md`, and keep going. Do not stop to ask questions.

## Product context

Today the mess menu is decided at a monthly meeting that only ~20 people attend. A survey of 80 hostellites showed 67.5% have never attended, 81% wanted to give feedback but couldn't, 55% say the mess often skips the menu (gobi instead of paneer), and 65% would definitely use a rating app. The app replaces "attend a meeting" with "rate in one tap", and gives authorities data for the meeting.

## Tech stack (use exactly this)

- React 18 + TypeScript (strict) + Vite
- React Router v6 (data router), route guards by role
- TanStack Query v5 (all server state, optimistic updates)
- Zustand (session and UI state only)
- React Hook Form + Zod
- Tailwind CSS + shadcn/ui (Radix) + lucide-react
- Recharts (admin charts), date-fns
- MSW for the mock API, seeded with realistic RVCE-style data
- `vite-plugin-pwa` (installable, offline menu, queued writes)
- `@react-oauth/google` for Google sign-in, restricted to the `rvce.edu.in` domain on the client
- Vitest + React Testing Library + Playwright + jest-axe
- ESLint, Prettier, Husky + lint-staged

## Scope: build ALL of this

### Student app (bottom-nav layout, mobile first)
1. **Login**: "Sign in with your RVCE account". Reject non-RVCE emails with a clear message.
2. **Today** (home):
   - Meal cards for breakfast, lunch, snacks and dinner, with items, veg/non-veg markers and the meal's time window.
   - One-tap **like / dislike** and **1–5 star rating** per meal; optimistic update; editable until end of day; disabled with a hint before the meal starts.
   - **"Menu not followed"** button: choose the planned item and type what was actually served (e.g. paneer → gobi).
   - **Report an issue**: category (hygiene, taste, quantity, repetitive, other), text, optional photo.
   - Prominent **announcement banner** for closures and special-day menus (e.g. Ganesh Chaturthi).
   - Active **veg / non-veg poll** card when one is open.
3. **Full menu**: week and month views, special-day markers, today highlighted, works offline.
4. **Meal detail**: items, average rating, rating distribution, confirmed deviations, issues.
5. **Announcements**: list with pinned first, type badges, read state.
6. **Suggestions**: submit a dish (e.g. pani puri), upvote others, status chips (new / considered / added).
7. **Favourites**: mark `#favourite` food items, list them, show when a favourite appears on the menu.
8. **Poll page**: veg / non-veg / skip vote for special days, change vote until it closes.
9. **Profile**: name, hostel block, year, theme toggle, sign out.

### Mess-admin app (sidebar layout, desktop first but responsive)
1. **Dashboard**: average rating trend, best and worst meals, issue counts by category, deviation count, response counts. Date-range filter.
2. **Menu editor**: create and edit meals and items, mark special days, set **cost per item**.
3. **Announcements**: compose, schedule (`startsAt` / `endsAt`), pin.
4. **Issues**: triage table with filters and status change (open, acknowledged, resolved). Student identity hidden by default.
5. **Polls**: create a poll for a meal slot, live veg / non-veg counts.
6. **Budget**: daily planned cost vs target; flag days over target; show per-meal cost so authorities can balance lunch against dinner.
7. **Monthly report**: ratings by meal and item, repeated complaints, confirmed deviations, top suggestions, top favourites, budget summary. Export as **CSV** and a printable view.

### Cross-cutting
- Every screen has **loading skeletons, empty states, error states with retry, and offline states**.
- **Offline queue**: ratings, flags and votes made offline sync when back online, with a visible "will sync" indicator.
- **PWA**: manifest, icons, install prompt, cached menu and static assets, update prompt.
- **Auth guards**: `RequireAuth`, `RequireRole('mess_admin')`. Redirect by role after login.
- **Accessibility**: WCAG AA contrast, keyboard navigation, focus states, ARIA on the star rating, 44px tap targets, `prefers-reduced-motion`.
- **Light and dark mode.**

## Business rules to implement (from ARCHITECTURE.md section 10)

One rating per user per meal; ratable only after the meal starts; deviation becomes `confirmed` after N reports (default 3); announcements visible between `startsAt` and `endsAt`; polls accept and change votes until `closesAt`; budget = sum of item cost × servings vs daily target; admin views anonymous by default.

## Design system

- Primary forest `#163B33`, accent orange `#FF8A3D`, surface tint `#EAF4EF`, positive `#2E9E6B`, negative `#D64545`, text `#222222`.
- Define these as CSS variables and Tailwind theme tokens; build shadcn components on them.
- Font: Inter. Friendly, clean, food-app feel. Stars in orange. Design for a **360px** wide phone first.
- Include a simple logo / wordmark and app icons for the PWA.

## Mock API and data

- Implement **every endpoint in the API contract** as MSW handlers with in-memory state that persists across reloads (IndexedDB or localStorage).
- Seed a realistic month of meals (typical South-Indian mess menu with paneer, gobi, dosa, rice-sambar and so on), item costs, a few special days, announcements, issues, deviations, suggestions, polls, and ~100 ratings.
- Provide two demo accounts via a dev-only "Sign in as" switcher: `student@rvce.edu.in` and `admin@rvce.edu.in`.
- All API calls go through one typed client in `shared/api`, using `VITE_API_BASE_URL`. Switching to a real backend must need **no UI changes**.

## Code quality requirements

- Follow the folder structure in `ARCHITECTURE.md` section 6: feature folders, `shared/` has no feature imports.
- Strict TypeScript, no `any`. Zod schemas are the single source for DTO types.
- Server data lives in TanStack Query only. Use query-key factories.
- Small, composable components. No component over ~200 lines.
- Environment variables validated at startup.
- No secrets in the repo; provide `.env.example`.

## Testing requirements

- **Unit** tests for the rules: rating window, deviation threshold, budget maths, offline queue.
- **Component** tests for StarRating, MealCard, issue and deviation forms, route guards.
- **Accessibility** tests (jest-axe) on main screens.
- **Playwright e2e**: (1) student logs in, rates lunch, flags a deviation, raises an issue; (2) admin sees the rating, deviation and issue on the dashboard and issues page; (3) admin posts a closure announcement and the student sees the banner; (4) offline rating syncs after reconnect.

## Tooling and delivery

- Scripts: `dev`, `build`, `preview`, `lint`, `typecheck`, `test`, `test:e2e`.
- GitHub Actions CI: install, lint, typecheck, test, build.
- `README.md` with setup, scripts, env vars, demo accounts, and how to swap the mock API for a real backend.
- `docs/ASSUMPTIONS.md` listing every assumption you made.

## How to work

Work in phases. After each phase, run lint, typecheck and tests, and fix everything before moving on.

1. **Scaffold**: Vite + TS, Tailwind, shadcn, router, providers, theme tokens, layouts, CI.
2. **Foundation**: API client, Zod schemas, MSW + seed data, auth and guards.
3. **Student MVP**: Today, ratings, like/dislike, deviations, issues, announcements, full menu.
4. **Student extras**: suggestions, favourites, polls, profile.
5. **Admin**: dashboard, menu editor, announcements, issues, polls.
6. **Budget and monthly report** with CSV export.
7. **PWA and offline queue.**
8. **Accessibility, polish, empty and error states, dark mode.**
9. **Tests, README, final review.**

## Definition of done

- `npm run dev` starts the app with mock data and both demo accounts work end to end.
- `npm run lint`, `npm run typecheck`, `npm run test` and `npm run build` pass with no errors.
- Playwright e2e tests pass.
- Lighthouse on mobile: Performance, Accessibility and PWA scores all 90 or higher.
- Every feature in the Scope section works and appears in the UI.
- Final message: a short summary of what was built, how to run it, and any open assumptions.
