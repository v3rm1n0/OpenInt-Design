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

`.github/workflows/deploy.yml` builds and deploys on every push to `main`, and can be run by hand. In the repository settings, set Pages, Source to "GitHub Actions". The workflow reads the base path from `actions/configure-pages` and passes it to the build as `BASE_PATH`. A project repository is served from `https://<user>.github.io/<repository name>/`, so the base is `/<repository name>/`. A user or organisation site (a repository named `<user>.github.io`) is served from the root, so the base is `/`.

## Browser support

A current Chrome, Edge, Safari or Firefox is expected. IndexedDB is required for saving projects. Where it is unavailable or fails (some private browsing modes), projects are kept in memory for the session and a warning banner ("Projects can't be saved in this browser mode") appears on the project list and in the editor. They are lost when the tab closes, so export anything you want to keep. Installing as an app and offline use need service worker support.

## Using the editor

Pick a tool from the toolbar: Select, Wall, Door, Window, Walkway, Block, Circle, Label. Undo, Redo and Delete sit at the end of the toolbar. On small screens a Plan button appears when the project has a background image and toggles the background panel.

- Wall: tap to place each corner. Tapping the last corner again ends the chain; tapping the first corner closes the room. The Done button or Escape also ends the chain.
- Door, Window, Walkway: tap a wall to place one.
- Block, Circle, Label: tap the canvas to place, then edit in the inspector.
- Select: tap an item to select it, drag to move it, use the handles to resize or reshape.
- Drag the canvas to pan; pinch to zoom. With a mouse, use the wheel to zoom and a non-primary button drag to pan.
- Keyboard: Ctrl/Cmd+Z undo, Ctrl/Cmd+Shift+Z or Ctrl/Cmd+Y redo, Delete or Backspace removes the selection, Escape cancels the current drawing.
