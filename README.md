# OpenInt Design

OpenInt Design is a mobile-first web app for sketching floor plans and laying out furniture. Draw walls, add doors and windows, place blocks and labels, set dimensions and colours, and walk through the result in a presentation view. It runs entirely in the browser and can be installed as a PWA.

## Features

- Walls with editable length, thickness and height
- Doors, windows and walkways placed on walls
- Several storeys, switched from the level stack at the bottom right of the canvas, stacked in the 3D view
- Floor panes: flat rectangles on the ground for rugs, tiles or zones
- Rectangular and circular blocks with labels, colour and height
- Optional background image (floor plan photo) with scale calibration
- Metric and imperial units
- Undo and redo
- Presentation view
- 3D view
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

Both formats hold the same project data. The file (`.openint.json`) includes the background image. The string is a compressed, copyable text form that leaves the background image out to keep it short, so a project imported from a string needs its plan image added again (select nothing in the editor and use Add floor plan image). Copy string is available for projects with a plan; the image is simply left out.

## Deploying to GitHub Pages

`.github/workflows/deploy.yml` builds and deploys on every push to `main`, and can be run by hand. In the repository settings, set Pages, Source to "GitHub Actions". The workflow reads the base path from `actions/configure-pages` and passes it to the build as `BASE_PATH`. A project repository is served from `https://<user>.github.io/<repository name>/`, so the base is `/<repository name>/`. A user or organisation site (a repository named `<user>.github.io`) is served from the root, so the base is `/`.

## Measurements

Wall lengths and room areas are measured to the wall centrelines, not to the inner faces. A room's area therefore includes half the thickness of each bounding wall, and the inspector and presenter label it as centreline. Wall thickness does not change a wall's length; free wall ends are cut square at the measured length.

## Storage

Projects live in this browser's storage only. Safari in particular can evict site data for sites that are not used for a while, and clearing site data removes everything. Install the app to your home screen or dock and use Export file regularly to keep a copy; the app asks the browser for persistent storage after the first save, but the browser may decline.

## Browser support

A current Chrome, Edge, Safari or Firefox is expected. IndexedDB is required for saving projects. Where it is unavailable or fails (some private browsing modes), projects are kept in memory for the session and a warning banner ("Projects can't be saved in this browser mode") appears on the project list and in the editor. They are lost when the tab closes, so export anything you want to keep. Installing as an app and offline use need service worker support.

## Using the editor

Pick a tool from the toolbar: Select, Wall, Door, Window, Walkway, Furniture, Circle, Label. Undo, Redo and Delete are pinned at the end of the toolbar, outside the scrolling tool row on small screens. On small screens the Plan button toggles the plan panel, where you can add or adjust the background image.

- Wall: tap to place each corner. Tapping the last corner again ends the chain; tapping the first corner closes the room. The Done button or Escape also ends the chain.
- Door, Window, Walkway: tap a wall to place one.
- Furniture, Circle: tap the canvas to place, then edit in the inspector.
- Label: tap an existing wall or object; it is selected and its label field in the inspector gets focus. Wall labels are drawn along the wall, opposite its length.
- Snap: the magnet button in the header turns grid, angle and wall-edge snapping on or off (on by default). Snapping to existing wall endpoints always stays on so rooms close. A new wall point near the body of another wall snaps onto it to form a T-junction, and room detection splits the wall there.
- Calibration: after tapping two points and entering their distance, "Also scale the drawing" (on by default when something is drawn) rescales the walls, openings and objects with the image, as one undo step.
- Select: tap an item to select it, drag to move it, use the handles to resize or reshape.
- Drag the canvas to pan; pinch to zoom. With a mouse, use the wheel to zoom and a non-primary button drag to pan.
- Keyboard: Ctrl/Cmd+Z undo, Ctrl/Cmd+Shift+Z or Ctrl/Cmd+Y redo, Delete or Backspace removes the selection, Escape cancels the current drawing.
