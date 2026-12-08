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
4. Open the live Formula 6 site in **two different browsers/accounts**. Sign in with Google and complete both racer profiles. The site automatically connects to the deployed Formula 6 lobby service; normal players never enter a server URL. The host clicks Create Lobby → Create Six-Letter Code. The other racer uses Join Lobby with that code; no friendship is required. Alternatively send a friend request by username, wait for the other racer to accept it in Friend Requests, then invite them while both are online.
5. The host sets **1–8 laps**, toggles NPCs, and clicks Start Race when at least two racers are present. Both clients see the F6 opening cinematic, two-second blackout, 15-second Sepang aerial, and the original supplied full-screen starting-grid film with live captions for each account’s display name, username, racing number and actual race position. A derived copy clears only the baked PLAYER/NPC identity labels, retains the original film's outlined position numerals at their original coordinates, and repeats its supplied driver portrait on every occupied grid slot (never an empty slot). The source film's 1TH/2TH/3TH endings are corrected to ST/ND/RD in the live overlay. The supplied title, continuous Mercedes border lines, red markers and film transitions remain. The unmodified single-player film is unchanged. A two-driver drivers-only lobby plays a pre-cut title + original 1st/2nd shot (no long seek to the end of the film); with NPCs it plays all seven original grid shots. Driver captions are shown only after the matching video frame decodes, never over the title frame. On mobile the race scene loads during the opening film instead of at the grid, and the grid timer starts only after its first decoded frame. If video playback fails, a still from the same supplied grid film and live driver captions appear for six seconds instead of skipping directly to race. Slot 3 is empty without NPCs and occupied by NPC 1 with NPCs. A phone uses a lightweight three-angle circuit aerial to avoid decoding the 17 MB model on its main thread; desktop uses the 3D model when it loads promptly. The server assigns a shared start timestamp when the host starts; it never waits on another player’s grid playback, tab, or device. Each client advances the original film on wall-clock time (including skipping a paused background interval on return), reveals its own loaded race near the shared start, and shows five lights before movement. A device that falls behind joins late rather than holding the other player. The upper-right `ms` reading is the WebSocket round-trip ping and appears only in multiplayer.

Deploy the updated Render service together with the website: it sets `startAt` when the host starts, with enough time for the opening, aerial and live grid. The old ready-acknowledgement wait is removed; an old server build would still wait for messages the current website never sends.

The production website already points to `https://formula-6-lobbies.onrender.com`. `VITE_LOBBY_URL` is a developer-only override for testing another service; visitors never need to configure it. The online WebView APK fetches website updates automatically; no reinstall for the website change. The updated Android APK opens Google sign-in in the device browser, then returns to the app through a `formula6://auth/callback` link (allowed in the project Supabase Auth redirect list). This native redirect needs APK version 1.2 or later; an old APK cannot gain it from a website update alone. Release APKs are test-signed: if Android rejects an update because the signing certificate differs, uninstall the old APK and install the new one. Supabase profiles remain online, but you must sign in again but players never need to enter the Render address.

## Operational notes

- If another racer leaves during a race, or the current racer's WebSocket closes during a race, the race ends locally and a dismissible DX281 disconnect popup appears with the Play screen's cream surface and green grass frame. Closing the popup does not silently resume a disconnected race.
- Render's free service may sleep, take time to wake, and drop WebSocket connections. A paid always-on instance is recommended for active races. This implementation keeps rooms **in memory on one Render instance**: a redeploy, crash, sleep, or second instance ends active rooms. Run exactly one instance; persistent rooms would require a shared store such as Redis.
- Both players must be on the same current website build. The website's existing old-session Refresh prompt handles stale tabs.
- The server verifies the Supabase access token and racer profile on connection, checks host-only settings and the two-player start gate, validates position/speed bounds, relays the host's NPC positions, and limits state updates. Browser physics are client-driven, so this is real-time synchronization, **not tournament-grade anti-cheat**. Network latency affects apparent positions; disconnecting a racer ends the room.
- Friend requests are stored in Supabase and polled every ten seconds: the recipient accepts or declines, and the sender can cancel a pending request. Only accepted friendships are mutual and appear in presence/invites. Presence and race invites work while both users have the lobby connection open; race invites are not stored for offline delivery. Sharing a six-letter code lets non-friends join.

## Local test

```sh
npm ci
npm test
SUPABASE_ANON_KEY=your_publishable_key ALLOWED_ORIGINS=http://localhost:5173 npm run server
# separate terminal: npm run dev
```

For local development set `VITE_LOBBY_URL=http://localhost:10000` before running Vite, and allow `http://localhost:5173` as an origin on your local server. Production browsers use the known Render service automatically.
