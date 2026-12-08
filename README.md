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

`src/App.jsx` owns the page elements; `src/engine.js` mounts the existing Three.js interaction/rendering engine into the React root and cleans it up on unmount. Styles are in `src/styles.css`. The Single Player option fades into a loading screen, plays the opening cinematic, holds a black screen for four seconds, then plays `startinggrid.mp3` over a 15-second, three-angle flyover of the supplied Sepang GLB model before fading into the title menu. If browser autoplay policy blocks the music, a tap-to-play button appears. Other game modes are not implemented yet.
