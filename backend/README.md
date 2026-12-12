# Mess Matters API

The Node API implements the frontend's /api/v1 contract. MongoDB stores menus, feedback, votes, budgets' input data, and signed-in sessions. Each authenticated browser receives an HttpOnly cookie. The database stores only its hash and expiry. Google sign-in requires a verified Google Workspace account in the configured RVCE domain. Accounts on ADMIN_EMAILS receive the mess admin role, and other verified RVCE accounts receive the student role.

## Run locally

1. Install Node.js 22.18 or later. In the repository root run `npm ci` and `npm --prefix backend ci`.
2. Copy `backend/.env.example` to `backend/.env`. Set `GOOGLE_CLIENT_ID`, `MONGODB_URI`, and the comma-separated `ADMIN_EMAILS`. Use Atlas or a local MongoDB database. The database user needs read/write and index creation permissions for this database.
3. Copy the root `.env.example` to `.env.local`. Set `VITE_GOOGLE_CLIENT_ID` to the same Google web client ID, `VITE_ENABLE_MSW=false`, and keep `VITE_API_BASE_URL=/api/v1`.
4. Add `http://localhost:5173` to the Google OAuth web client's Authorized JavaScript origins. Add `http://127.0.0.1:5173` if you use that address as well. The existing Google button exchanges an ID token, so it needs a client ID and authorized origins.
5. Run `npm --prefix backend start` in one terminal and `npm run dev` in another. Open the Vite URL. `http://localhost:5173/api/v1/health` should return `{"ok":true}` once MongoDB is reachable.

The API creates collection indexes on startup. A new database starts empty. Sign in as an allowlisted admin and add menu items and meal slots in the menu editor, then publish any desired announcements or polls. Mock demo records stay in the browser and are independent of the live database.

## Deploy

1. Create the MongoDB Atlas database user, then configure Atlas network access for the Render service's outbound IP ranges. Put the Atlas connection string in the Render environment as `MONGODB_URI`.
2. Connect the repository to Render as a Blueprint using `render.yaml`. Enter `GOOGLE_CLIENT_ID`, `MONGODB_URI`, `ADMIN_EMAILS`, and `APP_ORIGINS`. Use the exact production Vercel origin in `APP_ORIGINS`, for example `https://your-project.vercel.app`. Separate additional approved origins with commas. Wait for the Render service's `/health` route to return 200.
3. Import the repository root on Vercel as a Vite project. Set `API_PROXY_TARGET` to the Render HTTPS origin without a trailing slash, `VITE_ENABLE_MSW=false`, `VITE_API_BASE_URL=/api/v1`, and `VITE_GOOGLE_CLIENT_ID` to the same public Google client ID. `vercel.mjs` forwards API requests to Render through the Vercel origin. Use the Vercel URL for the website and sign-in.
4. Add the same production Vercel origin under Authorized JavaScript origins on the Google OAuth web client. A Vercel preview that needs sign-in requires its own origin in Google and Render.
5. Test with an RVCE student account and a separate allowlisted admin account. Create an item and today's meal via the admin account. Check the meal and submit feedback as a student, then check it in the admin dashboard and issue queue.

Only backend settings contain the Atlas connection string and role allowlist. Use the root Vercel variables for public client configuration and the API proxy origin. `SESSION_HOURS`, `DAILY_BUDGET_INR`, and `DEVIATION_CONFIRMATION_COUNT` default to 168, 32000 and 3.

## Verification

Run `npm --prefix backend test` for backend unit checks. For HTTP and MongoDB integration tests, set `TEST_MONGODB_URI` to a local MongoDB test server and run `npm --prefix backend run test:integration`. The suite creates and drops a uniquely named database and injects test Google identity claims. Google OAuth itself can be verified using live RVCE accounts after configuring the web client.
