# Play Formula 6 together (Render + Supabase)

The website is on Cloudflare Pages (`https://formula-6.pages.dev/`). Live rooms need one **separate** Node WebSocket service. This repository includes `render.yaml` so Render can deploy it. No private Supabase service-role key is needed.

## Deploy the lobby service on Render

1. Sign in to [Render](https://dashboard.render.com/) and connect your GitHub account to `isackdevs/Formula-6`. In **New → Blueprint**, select this repository and approve `render.yaml`. Alternatively make a **Web Service** with Node runtime, build command `npm ci`, start command `npm run server`, health check `/health`, and root directory left blank.
2. Set environment variables on that Render web service:
   - `SUPABASE_ANON_KEY`: the **publishable** key for the existing Formula 6 Supabase project. Find it in Supabase → Project Settings → API Keys (the same public key used in `src/Multiplayer.jsx`). Do **not** paste a `service_role`/secret key.
   - `SUPABASE_URL`: `https://cbbcrajyxgnwtmsyoswy.supabase.co` (already set in the Blueprint).
   - `ALLOWED_ORIGINS`: `https://formula-6.pages.dev` (already set). If using a custom site domain, add it separated by a comma; include `http://localhost:5173` for local development. Only these browser origins may open a lobby connection.
   - `PORT` is set automatically by Render. Do not set it manually.
3. Deploy and wait until the service is **Live**. Visit `https://YOUR-SERVICE.onrender.com/health`: it should return `{"ok":true}`. Copy the `https://...onrender.com` address (not `/health` or `/ws`). HTTPS is required for the hosted site; the client upgrades it to `wss://` automatically.
4. Open the live Formula 6 site in **two different browsers/accounts**. Sign in with Google and complete both racer profiles. On the Multiplayer panel, click Create Lobby, enter the Render address and Connect. Do this once on each device (the address is saved locally). The host clicks Create Six-Letter Code. The other racer uses Join Lobby with that code; no friendship is required. Alternatively add them by username and send an invite while both are online.
5. The host sets **1–8 laps**, toggles NPCs, and clicks Start Race when at least two racers are present. Both clients see the F6 loading screen, a short roster-based grid intro, the Sepang aerial, then the race with five lights. The upper-right `ms` reading is the WebSocket round-trip ping and appears only in multiplayer.

Optional: To preconfigure every browser, set `VITE_LOBBY_URL=https://YOUR-SERVICE.onrender.com` in **Cloudflare Pages → Settings → Environment variables** and redeploy the website. Otherwise each browser enters the URL once. The online WebView APK fetches website updates automatically; no reinstall for the website change. The updated Android APK opens Google sign-in in the device browser, then returns to the app through a `formula6://auth/callback` link (allowed in the project Supabase Auth redirect list). This native redirect needs APK version 1.2 or later; an old APK cannot gain it from a website update alone. Release APKs are test-signed: if Android rejects an update because the signing certificate differs, uninstall the old APK and install the new one. Supabase profiles remain online, but you must sign in again and re-enter the saved Render URL on that device.

## Operational notes

- Render's free service may sleep, take time to wake, and drop WebSocket connections. A paid always-on instance is recommended for active races. This implementation keeps rooms **in memory on one Render instance**: a redeploy, crash, sleep, or second instance ends active rooms. Run exactly one instance; persistent rooms would require a shared store such as Redis.
- Both players must be on the same current website build. The website's existing old-session Refresh prompt handles stale tabs.
- The server verifies the Supabase access token and racer profile on connection, checks host-only settings and the two-player start gate, validates position/speed bounds, relays the host's NPC positions, and limits state updates. Browser physics are client-driven, so this is real-time synchronization, **not tournament-grade anti-cheat**. Network latency affects apparent positions; disconnecting a racer ends the room.
- Friend addition/removal is mutual and stored in Supabase. Presence and invites work while both users have the lobby connection open; invites are not stored for offline delivery. Sharing a six-letter code lets non-friends join.

## Local test

```sh
npm ci
npm test
SUPABASE_ANON_KEY=your_publishable_key ALLOWED_ORIGINS=http://localhost:5173 npm run server
# separate terminal: npm run dev
```

The local site can enter `http://localhost:10000` as its server address. Browser-facing production code never calls localhost; this local address is only for deliberate development on the same machine.
