# Trail Notes — Final Application Plan

## Problem and target user

Weekend hikers need a quick way to find a day hike that fits their location, available time, and ability level without digging through scattered trail pages. Trail Notes is a small, curated field guide for hikers choosing their next day hike.

**Primary user:** a casual or weekend hiker planning a day outdoors, especially someone who wants a short, readable list rather than a large social discovery platform.

## Minimum viable product

1. Browse a curated, SQLite-backed catalog of day hikes with distance, elevation, estimated time, difficulty, region, and a short description.
2. Search by trail or park and filter trails by region.
3. Open a trail detail page from its URL; show a useful not-found view for an unknown trail ID.
4. Create an account, sign in/out, and see a protected account page populated by the authenticated backend profile.
5. Save and unsave hikes to an account-specific shortlist that persists in the backend database across browsers and restarts.

The MVP does not include user-submitted trails, maps/GPS, comments, payments, or social features.

### Stretch goals

- Add trail-condition reports and curator-managed trail updates.
- Add map previews and links to official park advisories.
- Let hikers build and share a day-hike checklist.
- Add a curator workflow for managing trail records.

## User stories and acceptance criteria

### 1. Find a suitable hike

**As a weekend hiker, I want to search and filter the trail catalog, so that I can find a hike that fits my plans.**

- The catalog initially displays all available trails and their key facts.
- Search matches trail name, park, or description without case sensitivity.
- Selecting a region shows only trails in that region; clearing filters restores the complete list.
- An empty result shows a clear message and a way to clear filters.

### 2. Inspect a trail before choosing it

**As a hiker, I want a dedicated page for each trail, so that I can review its details before I go.**

- Selecting a trail opens `/items/:id` and displays the record matching that ID.
- The detail view shows the trail name, park, region, distance, elevation, time, difficulty, and description.
- Refreshing a valid detail URL continues to show the same trail.
- An unknown ID shows a visible not-found message and a link back to the catalog.

### 3. Keep a shortlist

**As a signed-in hiker comparing options, I want to save and remove hikes, so that I can keep a personal shortlist across visits.**

- The save control clearly shows whether a trail is saved and is operable by keyboard.
- A signed-out visitor who tries to save or view saved hikes is redirected to login.
- Saving or removing a trail updates the saved count and saved-only filter after the API confirms the change.
- Saved trails are stored in SQLite under the authenticated user and remain after browser refreshes and server restarts.
- One user cannot read, add, or remove another user's saved trails.
- Invalid trail IDs return a useful API error and do not crash the catalog.

### 4. Use a personal account

**As a registered hiker, I want to sign in and view my account, so that I can confirm my authenticated session is active.**

- The login form requires both username and password before making a request.
- Valid credentials establish a backend session and show the signed-in username in the interface.
- Invalid credentials display the backend's useful error without clearing the form or crashing.
- `/dashboard` requires authentication; opening it directly while signed out redirects to `/login` with a clear notice.
- The dashboard loads its user profile from `GET /auth/me`; an expired session is handled as signed out.
- Logging out invalidates the backend session and returns the user to the signed-out state.

## Data model

| Entity | Important fields | Storage and relationship |
| --- | --- | --- |
| Trail | `id`, `name`, `park`, `region`, `distance`, `elevation`, `time`, `difficulty`, `description`, `image`, `image_alt` | Curated seed data from `src/trailData.js`, seeded into the persistent SQLite `trails` table. |
| User | `id`, `username`, `email`, `password_hash`, `created_at` | Managed by the authentication backend. Password hashes remain server-side and are never sent to or stored in the frontend. |
| Session | `token_hash`, `user_id`, `expires_at` | Server-side session; browser receives only the HTTP-only session cookie. A session belongs to one user. |
| Saved trail | `user_id`, `trail_id`, `created_at` | Persistent SQLite join table. Each saved trail references one User and one Trail; the `(user_id, trail_id)` pair is unique. |

## Views, routes, and user flow

| Route | View | Access |
| --- | --- | --- |
| `/` | Home and entry point to the guide | Public |
| `/items` | Searchable, region-filtered catalog and saved-only view | Public |
| `/items/:id` | Trail detail view, or trail not-found state | Public |
| `/login` | Username/password form | Public |
| `/register` | Account creation form | Public |
| `/dashboard` | Signed-in status, backend profile, and saved hikes | Protected |
| `*` | Application not-found view | Public |

**Main flow:** Home → browse `/items` → filter/search → open `/items/:id` → save a hike. A hiker may register or sign in at any point, then visit the protected dashboard and log out when finished.

## MVP API endpoints

The Trail Notes backend is maintained in this repository. During local development, the frontend calls the Express API on the same origin through Vite; production Express serves both the frontend and API.

| Method | Frontend path → backend path | Purpose | Expected outcomes |
| --- | --- | --- | --- |
| `GET` | `/api/trails?q=&region=` | Search/filter the curated trail catalog | `200` with matching trail records |
| `GET` | `/api/trails/:trailId` | Read a trail | `200`; `404` for an unknown ID |
| `POST` | `/api/auth/register` | Create a user with username, email, and password | `201`; validation/duplicate errors are visible |
| `POST` | `/api/auth/login` | Authenticate username and password and set the session cookie | `200` on success; `400` for missing fields; `401` for invalid credentials |
| `GET` | `/api/auth/me` | Restore/check the current user and populate `/dashboard` | `200` with profile; `401` when signed out or expired |
| `POST` | `/api/auth/logout` | Destroy the current backend session | `200`; frontend returns to signed-out state |
| `GET` | `/api/favorites` | Read the signed-in user's saved trails | `200`; `401` without a valid session |
| `PUT` | `/api/favorites/:trailId` | Save a trail for the signed-in user | `200`; `400` for invalid IDs; `404` when the trail does not exist; `401` when signed out |
| `DELETE` | `/api/favorites/:trailId` | Remove a saved trail for the signed-in user | `200`; `401` when signed out |

The favorites endpoints enforce ownership by deriving the user ID from the verified HTTP-only session; the frontend never supplies a user ID.

## Milestones

1. **Build the persistent API** — create the SQLite schema, seed curated trails, and implement public trail reads and account-scoped favorites.
2. **Finish the guide interface** — connect catalog and detail views to the API, finish filters, empty/error states, and require sign-in for saving.
3. **Complete authentication** — verify registration, valid/invalid login, protected dashboard redirect, profile and favorites requests, logout, and `401` handling.
4. **Test and document** — run automated API persistence/authorization tests plus lint/build; manually test routes, forms, favorites, browser refresh, and mobile layout.
5. **Deploy and demonstrate** — configure HTTPS and persistent database storage, verify the live flows, then record a concise walkthrough of the shipped application.

## Risks and mitigations

- **Database files can disappear on ephemeral hosts.** Deploy with a persistent volume mounted at `DATABASE_PATH`; verify account and favorite records after a service restart.
- **Session cookies may fail across frontend/backend origins.** Prefer a same-origin reverse proxy, HTTPS, HTTP-only secure cookies, and explicit credentialed CORS only when a proxy is not available. Verify login, profile, and logout in the browser Network panel.
- **Trail facts or external images may be stale or unavailable.** Keep the catalog small and curated, identify official park advisories as the source of truth, and provide useful alt text and a graceful image fallback before deployment.
- **Scope can grow beyond course time.** Treat maps, community reports, and trail administration as stretch goals; reserve the final milestone for integration testing, deployment, and the demonstration video.
