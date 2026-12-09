# Folder Visualiser

Single-page web app: drop in a ZIP, see its folder hierarchy as an interactive radial or vertical tree, and assign role-based access permissions per folder. All state lives in the browser — no backend, no database.

## Stack

- **Build:** Vite 5 + TypeScript 5
- **UI:** React 18, Tailwind, shadcn/ui (Radix primitives)
- **State:** Zustand with `localStorage` persistence
- **Visualisation:** D3 (`d3-hierarchy`, `d3-zoom`, `d3-shape`) rendered as React-controlled SVG
- **ZIP parsing:** `jszip` on the main thread (fast enough for typical folder hierarchies)
- **Icons:** lucide-react

## Scripts

```bash
npm install
npm run dev      # vite dev server on :5173
npm run build    # vite build -> dist/
npm run preview  # preview the production build
npm run check    # format check, lint, tsc --noEmit, tests; run before saying you are done
```

There is **no server**, **no database**, and **no environment variables**. Roles, theme, layout type, and color scheme persist in `localStorage` under the key `folder-visualiser`.

## Layout

```
client/src/
  App.tsx                        # mounts <Home/>; applies theme class to <html>
  main.tsx                       # React root
  index.css                      # Tailwind + CSS vars (light / dark)

  pages/home.tsx                 # main orchestrator (~150 lines)

  components/
    tree-view.tsx                # D3 SVG renderer with d3-zoom pan/zoom
    settings-panel.tsx           # Sheet: layout, theme, color scheme, actions
    role-manager-dialog.tsx      # CRUD + JSON export for roles
    role-toolbar.tsx             # bottom toolbar shown while editing role permissions
    loading-overlay.tsx          # full-screen progress overlay
    ui/                          # the 10 shadcn primitives the app uses (vendored)

  lib/
    palette.ts                   # ColorScheme presets + permission color mapping
    zip-to-tree.ts               # File -> FolderNode[] using jszip
    utils.ts                     # cn() helper

  hooks/
    use-toast.ts                 # shadcn toast

  store/app-store.ts             # zustand store + localStorage persist

shared/
  types.ts                       # FolderNode, Role, Permission, LayoutType
  layout.ts                      # computeLayout(folders, rootId, type) -> nodes/edges
```

## Architecture invariants

- **Single source of truth for layout:** `shared/layout.ts`. Both `TreeView` and any future "auto-layout" action go through `computeLayout()`. Built on `d3.tree()` + `d3.linkRadial`/`d3.linkVertical`.
- **Single store:** `useAppStore` in `client/src/store/app-store.ts`. Components read fields, never duplicate state. The store decides what is persisted vs. ephemeral via `partialize` (the project itself is **not** persisted — close the tab, ZIP is gone — but roles/theme/layout are).
- **No global event bus.** The previous codebase used `window.dispatchEvent('rolePermissionUpdate')` etc. Don't reintroduce that — pass props or read the store.
- **Permissions are stored on the role**, not in a separate table: `Role.permissions: Record<folderId, Permission>`. This shape works for export and round-trips through `localStorage` cleanly.
- **Folder IDs are UUIDs** generated client-side (`crypto.randomUUID`). Don't rely on numeric/serial IDs.
- **Theme is binary** (`light` | `dark`). The old codebase had five theme variants — that's removed. Add more by extending `app-store.ts` and `index.css`.

## Conventions

- Path aliases: `@/*` → `client/src/*`, `@shared/*` → `shared/*` (mirrored in `vite.config.ts` + `tsconfig.json`).
- Shared types between layout module and UI live in `shared/types.ts`.
- shadcn primitives in `client/src/components/ui/` are vendored — edit freely.
- D3 is used as a layout engine and path generator only. Rendering is React/JSX. Don't use `d3-selection` to mutate the DOM.

## Known gaps / next steps

- **No drag-to-reposition.** The old version had this; it wasn't persisted and was buggy. Drop or rebuild against the layout output (would need to override D3-computed positions per-node).
- **No project switching.** Single in-memory project. Add a project list backed by `localStorage` if needed.
- **No SVG/PNG export.** Easy to add — serialize the SVG and either download or rasterize via canvas.
- **Search / filter / collapse subtrees.** Not implemented in the new version. Hooks would go in `TreeView` (filtered nodes set) and `app-store` (collapsed IDs).
- **Worker-based ZIP parsing.** Not needed for normal sizes. If users hit big archives, move `zipToFolderTree` into a Web Worker.
