# Openint Design

A mobile-first web app for sketching floor plans and laying out furniture. Draw walls, add doors and windows, place blocks and labels, set dimensions and colours, and walk through the result in a presentation view. It runs entirely in the browser and can be installed as a PWA.

## Features

- Walls with editable length, thickness and height
- Doors, windows and walkways placed on walls
- Rectangular and circular blocks with labels, colour and height
- Optional background image (floor plan photo) with scale calibration
- Metric and imperial units
- Undo and redo
- Presentation view
- Export and import of projects as files or strings
- Works offline after the first visit

## Privacy

Everything stays on your device. Projects are stored in the browser's IndexedDB. There is no account, no tracking, no analytics, and the app makes no network requests at runtime: fonts are bundled and nothing is loaded from a CDN. After the first visit the service worker serves the app from its own cache.

## Development

The dev shell provides Node 22 and pnpm.

```sh
nix develop
pnpm install
pnpm dev
```

Scripts:

| Script | What it does |
| --- | --- |
| `pnpm dev` | Vite dev server (service worker disabled) |
| `pnpm test` | Run the Vitest suite once |
| `pnpm build` | Type-check and build to `dist/` |
| `pnpm preview` | Serve the production build |

`BASE_PATH` sets the public base path for the build, for example `BASE_PATH=/openint-design/ pnpm build`. It defaults to `/`.

## Project string vs file

Both formats hold the same project data. The file (`.openint.json`) includes the background image. The string is a compressed, copyable text form that leaves the background image out to keep it short, so a project imported from a string needs its background added again.

## Deploying to GitHub Pages

`.github/workflows/deploy.yml` builds and deploys on every push to `main`, and can be run by hand. In the repository settings, set Pages, Source to "GitHub Actions". The workflow builds with `BASE_PATH` set to `/<repository name>/`, so the site works from `https://<user>.github.io/<repository name>/`.

## Browser support

A current Chrome, Edge, Safari or Firefox is expected. IndexedDB is required for saving projects. In private browsing modes where it is unavailable, the app falls back to in-memory storage and shows a warning; projects are lost when the tab closes, so export anything you want to keep. Installing as an app and offline use need service worker support.

## Using the editor

Pick a tool from the toolbar: Select, Wall, Door, Window, Walkway, Block, Circle, Label. Plan opens the project panel on small screens, and Undo, Redo and Delete sit at the end of the toolbar.

- Wall: tap to place each corner. Tapping the first corner again closes the room; switch tools to stop drawing.
- Door, Window, Walkway: tap a wall to place one.
- Block, Circle, Label: tap the canvas to place, then edit in the inspector.
- Select: tap an item to select it, drag to move it, use the handles to resize or reshape.
- Drag the canvas to pan; pinch to zoom. On desktop use the mouse wheel to zoom.
