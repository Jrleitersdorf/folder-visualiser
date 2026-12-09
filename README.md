# Folder Visualiser

Drop in a ZIP, see its folder hierarchy as an interactive radial or vertical tree, and assign role-based access permissions per folder. Pure client-side — your data never leaves the browser.

![radial tree screenshot placeholder](#)

## Features

- **ZIP → tree** — drag-drop or click-upload a `.zip`, get an interactive folder hierarchy
- **Two layouts** — radial (D3 radial tree) or vertical (top-down)
- **Pan & zoom** — d3-zoom on the canvas; smooth on large trees
- **Role manager** — define roles, click folders to assign read/write, read-only, or no-access
- **Six color schemes**, light and dark theme
- **Export** roles + folder structure as JSON
- **No server, no database** — everything is `localStorage`

## Quick start

```bash
npm install
npm run dev
# open http://127.0.0.1:5173
```

## Scripts

| Command           | What it does                             |
| ----------------- | ---------------------------------------- |
| `npm run dev`     | Vite dev server on port 5173             |
| `npm run build`   | Production build into `dist/`            |
| `npm run preview` | Preview the production build             |
| `npm run check`   | Format check, lint, type check and tests |

## Project structure

See [AGENTS.md](AGENTS.md) for architecture and conventions, and [docs/roadmap.md](docs/roadmap.md) for what is next.
