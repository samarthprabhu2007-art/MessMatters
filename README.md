# Mess Matters · RVCE Hostel Dining

A mobile-first React frontend for RVCE hostel dining. The student workspace covers menus, meal ratings, feedback, favourites, suggestions and polls. The mess-admin workspace covers analytics, menu planning, announcements, issue triage, polling, budgets and meeting reports.

## Run locally

Requires Node.js 22 or later.

```bash
npm install
npm run dev
```

Open the local URL printed by Vite. At the login screen select **Continue as student** or **Continue as mess admin**. The demo accounts are `student@rvce.edu.in` and `admin@rvce.edu.in`. Use the same browser profile to see demo submissions carry over when switching roles. Browser site data controls the demo database.

| Command                           | Purpose                                 |
| --------------------------------- | --------------------------------------- |
| `npm run dev`                     | Start the frontend with MSW demo data   |
| `npm run lint`                    | ESLint                                  |
| `npm run typecheck`               | Strict TypeScript                       |
| `npm run test`                    | Unit, component and accessibility tests |
| `npx playwright install chromium` | Install the Playwright Chromium browser |
| `npm run test:e2e`                | Run browser workflows                   |
| `npm run build`                   | Build static frontend assets            |
| `npm run preview`                 | Preview the built assets                |

## Connect an API

Copy `.env.example` to `.env.local`, set `VITE_ENABLE_MSW=false`, and configure `VITE_API_BASE_URL`, `VITE_GOOGLE_CLIENT_ID` and `VITE_ALLOWED_EMAIL_DOMAIN`. Add your frontend origins to the Google OAuth client and deploy on HTTPS. Routes call the typed client in `src/shared/api/client.ts`. The API must return the schemas in `src/shared/api/schema.ts`, verify Google tokens and the RVCE domain, and enforce its own session and role authorization.

The installed PWA and its app shell are active when the mock API is disabled. The MSW and PWA service workers otherwise share the same service-worker scope. The running mock demo still keeps previously viewed menu data locally and queues eligible student changes while the page is open.
