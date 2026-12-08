# Formula 6 World Championship

A React + Vite frontend with a Three.js-rendered menu and settings UI. The opening still and videos are separate media files under `src/assets/` rather than data embedded in HTML.

## Run locally

```sh
npm install
npm run dev
```

Open the URL printed by Vite. To build and serve the production bundle:

```sh
npm run build
npm run preview
```

`src/App.jsx` owns the page elements; `src/engine.js` mounts the existing Three.js interaction/rendering engine into the React root and cleans it up on unmount. Styles are in `src/styles.css`. The Single Player option fades into a loading screen, plays the opening cinematic, holds black for two seconds, then plays `startinggrid.mp3` over a 15-second, three-angle flyover of the supplied Sepang GLB model. The sponsor image fades in along the bottom for ten seconds. Music continues through the edited `startinggrid.mp4` presentation, then the film crossfades into the playable Sepang race and music gives way to the car audio. The reference HTML's track, car and WASD/arrow/Space driving mechanics are extracted into `public/race-data.js` and `public/race.js`; its pit lane, entry/exit, pit boxes, stop logic and pit HUD are removed. Five custom red start lights illuminate before controls unlock at lights out. Thirteen lightweight Mercedes-style NPCs follow the Sepang centreline from the video-matched grid slots, with simple lane changes; the player is the fourteenth driver in slot 13. An F6 timing tower uses the cropped timing screenshot supplied by the user as its panel artwork, overlays fourteen live Mercedes driver rows, and animates overtakes. NPC difficulty (Easy/Normal/Hard) is available in main Settings and the race pause menu; the radio graphic is not implemented. The cinematic GLB is still used only for the opening aerial. On touchscreens the race includes raised, thumb-sized steering, throttle, brake and camera controls. Independent touch contacts allow simultaneous steering and throttle; the mobile cockpit uses the same wheel-height POV as desktop, and NPC transforms and frame pacing are optimized for slower phones. Esc/P or the pause button opens a pause menu with Resume, Settings and Exit to Main Menu. The menu's Sunny/Cloudy/Rainy, Halo and volume settings carry into the race; pause-menu changes update those same choices for the next race. Rain changes visibility, light, rain particles and vehicle grip. Video overlays use native playback without rendering the menu behind them, and the aerial renderer caps resolution on touch devices. If autoplay blocks music, a tap-to-play button appears. Multiplayer uses the separate synchronized lobby service described below.

## Android WebView APK

The `android/` Gradle project is a **thin online WebView** that opens the live website at `https://formula-6.pages.dev/`. It launches in sensor landscape and uses an F6-over-race-car launcher icon. Game, videos, and circuit assets are fetched from the website, not bundled into the APK; the APK needs internet access. Website deployments update both browser and APK users without shipping another APK. Each app launch requests fresh page HTML; the website itself checks `/version.json` and displays a Refresh button for an old open session. External navigation is blocked. Long-press menus, vibration feedback, and text-selection handles are disabled in the app; desktop/mobile web styles also suppress long-press selection.

With JDK 17, Android SDK Platform 35 and build-tools 35.0.0, and Gradle 8.9:

```sh
npm ci && npm test && npm run build # website validation; not bundled into the APK
gradle -p android :app:assembleRelease
cp android/app/build/outputs/apk/release/app-release.apk apk-release.apk
```

The GitHub Actions **Android APK release** workflow runs these steps on `main` and uploads `apk-release.apk`. A manual run on a non-main branch with `attach-to-branch` can also attach the requested APK file directly to that branch for download. The release variant is **test-signed with the Android debug key**, so it is installable for testing but not a production/Play Store signing identity; installing an APK made on a different runner may require uninstalling the old copy first. Keep a private release keystore outside the repository before public distribution.

`version.json` is published directly on the website alongside each Vite build. Active website sessions (desktop browser, mobile browser and online APK WebView) check for a changed build on focus and periodically; when it changes, they show “The current session is old. Refresh the page.” and a Refresh button. A network outage does not incorrectly label a session stale.

### Multiplayer identity (Supabase)
The multiplayer panel uses the three supplied artwork files unchanged. Google sign-in and racer profiles use Supabase; live lobbies, six-letter codes, consent-based friend requests, accepted-friend presence/invites, 1–8 lap settings and synchronized racing use a separate Render WebSocket server (see `docs/multiplayer-render.md`). The website knows the deployed Render address and connects without asking players for a server URL. A lobby requires two signed-in players and completed profiles to start. The host's NPC state and all racers' car positions are relayed by the server, with sanity checks; the multiplayer-only HUD shows round-trip ping. Browser play requires the Render service to be deployed and reachable. The updated Android wrapper opens Google sign-in in the system browser and returns to the APK; installing APK version 1.2 or later is required for this native callback. The public Supabase publishable key is not a service-role secret.

Grid marker cleanup: `src/assets/startinggrid.mp4` retains the supplied film's timing/cuts but blends away the opaque near-black rectangular backing around the red start-grid markers. Its untouched source is `scripts/startinggrid-source.mp4`; regenerate with `scripts/clean-grid-backing.py` (Python, NumPy and ffmpeg). The file is preprocessed once, not chroma-keyed every frame on mobile.
