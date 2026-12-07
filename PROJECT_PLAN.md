# Trail Notes — Final Application Plan

## Problem and target user

Weekend hikers need a quick way to find a day hike that fits their location, available time, and ability level without digging through scattered trail pages. Trail Notes is a small, curated field guide for hikers choosing their next day hike.

**Primary user:** a casual or weekend hiker planning a day outdoors, especially someone who wants a short, readable list rather than a large social discovery platform.

## Minimum viable product

1. Browse a curated catalog of day hikes with distance, elevation, estimated time, difficulty, region, and a short description.
2. Search by trail or park and filter trails by region.
3. Open a trail detail page from its URL; show a useful not-found view for an unknown trail ID.
4. Create an account, sign in/out, and see a protected account page populated by the authenticated backend profile.
5. Save and unsave hikes to a shortlist that persists in the current browser.

The MVP does not include user-submitted trails, maps/GPS, comments, payments, or social features.

### Stretch goals

- Sync saved hikes across devices through authenticated favorites endpoints.
- Add trail-condition reports and curator-managed trail updates.
- Add map previews and links to official park advisories.
- Deploy the frontend and backend with HTTPS and a same-origin API proxy.
- Add an admin/curator workflow for managing trail records.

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

**As a hiker comparing options, I want to save and remove hikes, so that I can keep a shortlist for later.**

- The save control clearly shows whether a trail is saved and is operable by keyboard.
- Saving or removing a trail updates the saved count and saved-only filter immediately.
- Saved IDs persist in browser storage across refreshes on the same device.
- Invalid or stale saved IDs do not crash the catalog and are ignored when rendering.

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
| Trail | `id`, `name`, `park`, `region`, `distance`, `elevation`, `time`, `difficulty`, `description`, `image`, `imageAlt` | Curated seed data in `src/trailData.js` for the MVP. One trail can appear in the catalog and its detail view. |
| User | `id`, `username`, `email`, `role`, `created_at` | Managed by the authentication backend. Password hashes remain server-side and are never sent to or stored in the frontend. |
| Session | Authenticated user ID, role, expiry | Server-side session; browser receives only the HTTP-only session cookie. A session belongs to one user. |
| Saved trail | `trailId` | MVP: browser local storage on the current device. It references a Trail ID; no cross-device sync is promised. |

## Views, routes, and user flow

| Route | View | Access |
| --- | --- | --- |
| `/` | Home and entry point to the guide | Public |
| `/items` | Searchable, region-filtered catalog and saved-only view | Public |
| `/items/:id` | Trail detail view, or trail not-found state | Public |
| `/login` | Username/password form | Public |
| `/register` | Account creation form | Public |
| `/dashboard` | Signed-in status and backend user profile | Protected |
| `*` | Application not-found view | Public |

**Main flow:** Home → browse `/items` → filter/search → open `/items/:id` → save a hike. A hiker may register or sign in at any point, then visit the protected dashboard and log out when finished.

The current `/admin` page calls an inventory-statistics endpoint from the reused Application Development I backend. That is an authorization integration demonstration, not part of the Trail Notes MVP. Before final release, remove it or replace it with a Trail Notes curator feature backed by Trail Notes data; do not present inventory statistics as hiking content.

## MVP API endpoints

The current backend is `noah915/application-development-1`, under `final-project`. During local development, the frontend calls these same-origin proxy paths; Vite forwards `/api` to the backend and strips the prefix.

| Method | Frontend path → backend path | Purpose | Expected outcomes |
| --- | --- | --- | --- |
| `POST` | `/api/auth/register` → `/auth/register` | Create a user with username, email, and password | `201`; validation/duplicate errors are visible |
| `POST` | `/api/auth/login` → `/auth/login` | Authenticate username and password and set the session cookie | `200` on success; `400` for missing fields; `401` for invalid credentials |
| `GET` | `/api/auth/me` → `/auth/me` | Restore/check the current user and populate `/dashboard` | `200` with profile; `401` when signed out or expired |
| `POST` | `/api/auth/logout` → `/auth/logout` | Destroy the current backend session | `200`; frontend returns to signed-out state |

Trail catalog and saved IDs are local to the frontend in the MVP; they do not depend on the inventory API. If server-synced favorites are approved as a stretch goal, add authenticated `GET /favorites`, `PUT /favorites/:trailId`, and `DELETE /favorites/:trailId` endpoints with ownership enforced by the backend.

## Milestones

1. **Confirm scope and integration** — keep the product focused on a curated hiking guide; retain only auth/profile backend calls in the MVP and document the unrelated admin demo.
2. **Finish the core guide** — verify the trail data, search/filter behavior, detail and invalid-ID views, accessible save controls, and local persistence.
3. **Complete authentication** — verify registration, valid/invalid login, protected dashboard redirect, profile request, logout, and `401` handling.
4. **Test and document** — run lint/build, manually test direct URLs, refresh, browser Back, empty search, saved-state persistence, and Network-panel cookie/API behavior; update setup and test notes.
5. **Deploy and submit** — configure HTTPS and a same-origin proxy for the backend, check secrets and environment configuration, then verify the deployed public and protected flows.

## Risks and mitigations

- **Reused backend does not model hiking data.** Its protected admin endpoint reports inventory statistics, unrelated to Trail Notes. Keep the MVP limited to auth/profile calls; remove the admin demo or implement a hike-specific curator API only if time permits.
- **Session cookies may fail across frontend/backend origins.** Prefer a same-origin reverse proxy, HTTPS, HTTP-only secure cookies, and explicit credentialed CORS only when a proxy is not available. Verify login, profile, and logout in the browser Network panel.
- **Trail facts or external images may be stale or unavailable.** Keep the catalog small and curated, identify official park advisories as the source of truth, and provide useful alt text and a graceful image fallback before deployment.
- **Scope can grow beyond course time.** Treat maps, community reports, cross-device favorites, and trail administration as stretch goals; reserve the final milestone for integration testing and deployment rather than adding features.
