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

`src/App.jsx` owns the page elements; `src/engine.js` mounts the existing Three.js interaction/rendering engine into the React root and cleans it up on unmount. Styles are in `src/styles.css`. The Single Player option plays a loading sequence and opening cinematic; other game modes are not implemented yet.
