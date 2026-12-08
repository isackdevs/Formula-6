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

`src/App.jsx` owns the page elements; `src/engine.js` mounts the existing Three.js interaction/rendering engine into the React root and cleans it up on unmount. Styles are in `src/styles.css`. The Single Player option fades into a loading screen, plays the opening cinematic, holds a black screen for two seconds, then plays `startinggrid.mp3` over a 15-second, three-angle flyover of the supplied Sepang GLB model then crossfades into the edited `startinggrid.mp4` grid presentation while the music continues. A second aerial shot follows before the scene and music fade together into the title menu. The grid video cuts were blended to avoid blank frames and abrupt text changes. The supplied Sepang sponsor image fades in along the bottom of the flyover, stays for ten seconds, then fades out. If browser autoplay policy blocks the music, a tap-to-play button appears. Other game modes are not implemented yet.
