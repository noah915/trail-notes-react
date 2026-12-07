# Trail Notes demo video outline

Target length: 5–7 minutes. Use the deployed site when available; otherwise say clearly that the demonstration is local. Do not show or narrate a real personal password.

## Walkthrough

1. **Purpose and user (30–45 sec)** — Introduce Trail Notes as a curated day-hike guide for weekend hikers choosing a route by region, difficulty, and time.
2. **Find a hike (60 sec)** — Open the trail catalog, search by name or park, select a region, clear filters, and show the no-results message.
3. **Trail details (45 sec)** — Open a hike, point out distance, elevation, time, difficulty, and description. Open an invalid trail URL and show the not-found message.
4. **Account validation and sign-in (60–90 sec)** — Show that saving while signed out requests sign-in. On the registration page, demonstrate required fields or a short-password error, then create a demonstration account or sign in with a prepared non-personal account.
5. **Persistent saved hikes (60–90 sec)** — Save a hike, open the account dashboard, refresh the page, and show that the saved hike remains. Remove it and confirm the shortlist updates.
6. **Protected route and API (45 sec)** — Log out and open `/dashboard` directly to show the redirect. In the browser Network panel, identify the trail request, login/profile requests, and favorites GET/PUT/DELETE calls; point out that the session cookie is HTTP-only.
7. **Technology and project structure (30–45 sec)** — Briefly show `src/`, `server/`, SQLite persistence, React/Vite, Express, and the test command. Finish with the public repository and deployed URL.

Keep the browser text readable, avoid exposing passwords or private browser data, and keep the narration focused on the finished user workflow rather than reading source code.
