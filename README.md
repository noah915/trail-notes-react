# Trail Notes

Trail Notes is a responsive day-hike field guide. Discover a curated trail list, inspect route details, and save a personal shortlist across visits.

See [PROJECT_PLAN.md](./PROJECT_PLAN.md) for the target user, MVP, acceptance criteria, data model, routes, API, milestones, and risks.

## Get started

```sh
git clone https://github.com/noah915/trail-notes-react.git
cd trail-notes-react
npm install
npm run dev:api
```

In a second terminal, run `npm run dev`. Open the Vite URL, usually `http://localhost:5173`. Vite proxies `/api` requests to the local Express server on port `3001`.

The API uses `data/trail-notes.sqlite` by default. To store it elsewhere, set `DATABASE_PATH` before starting the API. For local testing, the backend can use any disposable database path.

## Scripts

- `npm run dev` starts the Vite frontend.
- `npm run dev:api` starts the backend with Node watch mode.
- `npm run build` creates the production frontend in `dist/`.
- `npm start` serves the built frontend and API from one Express process.
- `npm test` runs API and persistence tests.
- `npm run lint` checks the source files with ESLint.

There is no pre-created public test account. Create a demonstration account at `/register`; use it to inspect the protected dashboard and account-specific saved trails.

## Application structure

- `src/App.jsx` loads the trail catalog and the signed-in user's favorites from the API.
- `src/pages/` contains home, catalog, details, login, registration, and account views.
- `src/auth/` restores the authenticated user and protects account views.
- `src/api.js` sends same-origin JSON requests with the HTTP-only session cookie.
- `server/` implements the Express API, validation, password hashing, authorization, SQLite schema, and trail seeding.
- `src/trailData.js` supplies the curated trail seed records; the API stores them in SQLite.

React Router handles navigation. Search and region filters run against the API-provided catalog. Favorites are tied to the signed-in account and remain in the database across browser sessions.

## Backend authentication

The backend is part of this repository; Trail Notes no longer depends on the unrelated inventory service. Passwords are hashed with bcrypt. Login creates a random opaque session token, stores only its SHA-256 hash in SQLite, and returns it in an HTTP-only, SameSite=Lax cookie. The cookie is Secure in production. Protected API routes verify the session and bind saved hikes to the current user.

This MVP has no role-restricted endpoints, so it does not produce `403` responses; unauthenticated protected requests return `401`, and authenticated favorites are scoped to the current account.

## API

| Method | Path | Purpose |
| --- | --- | --- |
| `GET` | `/api/health` | Deployment health check |
| `GET` | `/api/trails?q=&region=` | Search/filter the curated trail catalog |
| `GET` | `/api/trails/:trailId` | Read one trail or return 404 |
| `POST` | `/api/auth/register` | Validate input and create an account |
| `POST` | `/api/auth/login` | Verify credentials and create a session |
| `GET` | `/api/auth/me` | Read the current user (protected) |
| `POST` | `/api/auth/logout` | Revoke the current session |
| `GET` | `/api/favorites` | Read the current user's saved trails (protected) |
| `PUT` | `/api/favorites/:trailId` | Save a trail for the current user (protected) |
| `DELETE` | `/api/favorites/:trailId` | Remove a saved trail (protected) |

## Deployment

`render.yaml` configures a single Render web service that builds the frontend, serves the API and React app from the same origin, and stores the SQLite database on a persistent disk. Deploy the blueprint from the GitHub repository; Render will generate the public service URL. The blueprint uses a paid `0.5c-512mb` service and persistent disk. Confirm current Render pricing before creating it. Production sets `NODE_ENV=production`, enabling the Secure session cookie.

For any host, the database must use persistent storage; an ephemeral container filesystem loses accounts and favorites after redeploy. Keep the database path outside `dist/` and never commit the SQLite file.

Use [DEMO_SCRIPT.md](./DEMO_SCRIPT.md) as a short outline for the required project walkthrough video.

Never commit passwords, test-user credentials, session/signing secrets, database credentials, private keys, or production `.env` files. Frontend `VITE_*` variables are public once built; they must never contain secrets.
