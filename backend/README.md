# Mess Matters API

The Node API implements the frontend's /api/v1 contract. MongoDB stores menus, feedback, votes, budget input data, and signed-in sessions. Each authenticated browser receives an HttpOnly cookie, and the database stores a hash of its session token. Students sign in with a verified Google Workspace account in the RVCE domain. Staff use the separately configured email and password to receive the mess admin role.

## Set up the staff account

Run this in PowerShell from the repository root. Enter a unique password of at least 15 characters when prompted.

```powershell
Read-Host "Staff password" -MaskInput | node backend/hash-staff-password.mjs
```

Set `STAFF_LOGIN_EMAIL` to the staff account's login email and `STAFF_PASSWORD_HASH` to the command's output. The email is a login identifier and does not need a mailbox. Keep both values in `backend/.env` locally or in Render's environment settings. Replace both settings for a different account, or generate a fresh hash to rotate the password. Changing the email or hash ends existing staff sessions once the API restarts. This configuration replaces `ADMIN_EMAILS`.

## Run locally

1. Install Node.js 22.18 or later. In the repository root run `npm ci` and `npm --prefix backend ci`.
2. Copy `backend/.env.example` to `backend/.env`. Set `GOOGLE_CLIENT_ID`, `MONGODB_URI`, `STAFF_LOGIN_EMAIL`, and `STAFF_PASSWORD_HASH`. Use Atlas or a local MongoDB database. The database user needs read/write and index creation permissions for this database.
3. Copy the root `.env.example` to `.env.local`. Set `VITE_GOOGLE_CLIENT_ID` to the same Google web client ID, `VITE_ENABLE_MSW=false`, and keep `VITE_API_BASE_URL=/api/v1`.
4. Add `http://localhost:5173` to the Google OAuth web client's Authorized JavaScript origins. Add `http://127.0.0.1:5173` if you use that address as well. The existing Google button exchanges an ID token, so it needs a client ID and authorized origins.
5. Run `npm --prefix backend start` in one terminal and `npm run dev` in another. Open the Vite URL. `http://localhost:5173/api/v1/health` should return `{"ok":true}` once MongoDB is reachable.

The API creates collection indexes on startup. A new database starts empty. Open **Mess staff sign-in**, then add menu items and meal slots in the menu editor. Mock demo records stay in the browser and are independent of the live database.

## Deploy

1. Create the MongoDB Atlas database user, then configure Atlas network access for the Render service's outbound IP ranges. Put the Atlas connection string in the Render environment as `MONGODB_URI`.
2. Connect the repository to Render as a Blueprint using `render.yaml`. Enter `GOOGLE_CLIENT_ID`, `MONGODB_URI`, `STAFF_LOGIN_EMAIL`, `STAFF_PASSWORD_HASH`, and `APP_ORIGINS`. Use the exact production Vercel origin in `APP_ORIGINS`, such as `https://your-project.vercel.app`. Separate additional approved origins with commas. Wait for the Render service's `/health` route to return 200.
3. Import the repository root on Vercel as a Vite project. Set `API_PROXY_TARGET` to the Render HTTPS origin without a trailing slash, `VITE_ENABLE_MSW=false`, `VITE_API_BASE_URL=/api/v1`, and `VITE_GOOGLE_CLIENT_ID` to the same public Google client ID. `vercel.mjs` forwards API requests to Render through the Vercel origin. Use the Vercel URL for the website and sign-in.
4. Add the same production Vercel origin under Authorized JavaScript origins on the Google OAuth web client. A Vercel preview that needs sign-in requires its own origin in Google and Render.
5. Test with an RVCE Google student account and the configured staff password account. Create an item and today's meal via the staff account. Check the meal and submit feedback as a student, then check it in the admin dashboard and issue queue.

Keep the Atlas connection string and staff password hash in the backend settings. Use the root Vercel variables for public client configuration and the API proxy origin. `SESSION_HOURS`, `DAILY_BUDGET_INR`, and `DEVIATION_CONFIRMATION_COUNT` default to 168, 32000 and 3.

## Verification

Run `npm --prefix backend test` for backend unit checks. For HTTP and MongoDB integration tests, set `TEST_MONGODB_URI` to a local MongoDB test server and run `npm --prefix backend run test:integration`. The suite creates and drops a uniquely named database and injects test Google identity claims. Google OAuth itself can be verified using live RVCE accounts after configuring the web client.
