# Folder Visualiser

Drop in a ZIP and see its folders as a radial or vertical tree. Then define roles and paint who can read or write which folder. It runs entirely in the browser, so the archive never leaves your machine.

![This repo's own folders in the radial layout](docs/screenshot.png)

That's this repo, zipped and dropped in.

## Run it

You need Node 22 or newer.

```bash
npm ci
npm run dev
```

Then open http://127.0.0.1:5173 and drop a `.zip` on the page, or use Upload ZIP.

`npm run build` writes a static site to `dist/`, and `npm run preview` serves it. `npm run check` runs the format check, lint, type check and tests, the same as CI.

## What you can do

- Switch between a radial and a vertical layout, and pan and zoom with the mouse or a trackpad.
- Pick one of six color schemes and a light or dark theme.
- Add roles, then pick a role and a permission (read/write, read only, no access) and click folders to paint it on. Click a folder again to clear it.
- Export the roles and the folder tree as one JSON file.

Roles, theme, layout and color scheme are saved in `localStorage`. The loaded ZIP is not, so closing the tab drops it. Painted permissions don't come back either: each upload gives every folder a fresh ID, so after a reload a role's old permissions no longer match any folder. The roadmap has the open question.

## How it works

JSZip reads the archive in the browser and `zipToFolderTree` turns its file paths into a flat list of folders, skipping junk like `__MACOSX` and `.DS_Store`. `computeLayout` hands that list to `d3.tree()`, either around a circle or top-down, and returns positions and edges. React draws the SVG from those positions; D3 only does the math and the zoom. State lives in one Zustand store.

## Code layout

```
client/src/
  pages/home.tsx         the page: upload, settings, role editing
  components/            tree view, settings, roles dialog, toolbar
  components/ui/         the shadcn primitives the app uses
  lib/zip-to-tree.ts     ZIP file to folder list
  store/app-store.ts     Zustand store, persisted to localStorage
shared/
  layout.ts              folder list to positioned nodes and edges
  types.ts
```

Tests sit next to the code as `*.test.ts`. [AGENTS.md](AGENTS.md) has the architecture rules.

## Status

It works end to end as a v0.1. What I'd add next (search and collapse for big trees, SVG export) is in [docs/roadmap.md](docs/roadmap.md).

## License

There is no LICENSE file yet.
