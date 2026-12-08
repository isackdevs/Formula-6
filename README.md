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

`src/App.jsx` owns the page elements; `src/engine.js` mounts the existing Three.js interaction/rendering engine into the React root and cleans it up on unmount. Styles are in `src/styles.css`. The Single Player option fades into a loading screen, plays the opening cinematic, holds black for two seconds, then plays `startinggrid.mp3` over a 15-second, three-angle flyover of the supplied Sepang GLB model. The sponsor image fades in along the bottom for ten seconds. Music continues through the edited `startinggrid.mp4` presentation, then the film crossfades into the playable Sepang race and music gives way to the car audio. The reference HTML's track, car and WASD/arrow/Space driving mechanics are extracted into `public/race-data.js` and `public/race.js`; its pit lane, entry/exit, pit boxes, stop logic and pit HUD are removed. Five custom red start lights illuminate before controls unlock at lights out. The cinematic GLB is still used only for the opening aerial. On touchscreens the race includes on-screen steering, throttle, brake and camera controls. Esc/P or the pause button opens a pause menu with Resume, Settings and Exit to Main Menu. The menu's Sunny/Cloudy/Rainy, Halo and volume settings carry into the race; pause-menu changes update those same choices for the next race. Rain changes visibility, light, rain particles and vehicle grip. Video overlays use native playback without rendering the menu behind them, and the aerial renderer caps resolution on touch devices. If autoplay blocks music, a tap-to-play button appears. Other game modes are not implemented yet.
