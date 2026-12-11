# AGENTS.md

Client-only Vite + React + TypeScript SPA: drop in a ZIP, see its folders as a radial or vertical D3 tree, and paint per-role permissions onto folders. Finished as v0.1; ideas left are in [docs/roadmap.md](docs/roadmap.md).

## Commands

```bash
npm ci
npm run dev      # Vite dev server on :5173
npm run build    # production build into dist/
npm run check    # format check, lint, tsc --noEmit, tests; run before saying you are done
npm run format   # Prettier --write on the whole repo
```

A husky pre-commit hook runs ESLint and Prettier on staged files. CI (`.github/workflows/ci.yml`) runs `npm run check`.

No server, no database, no environment variables. Roles, theme, layout type and color scheme persist in `localStorage` under the key `folder-visualiser`.

## Layout

```
client/src/
  App.tsx                    # mounts <Home/>; applies theme class to <html>
  pages/home.tsx             # orchestrator: upload, settings, role editing
  components/
    tree-view.tsx            # SVG renderer; d3-zoom for pan and zoom
    settings-panel.tsx       # sheet: layout, theme, color scheme, actions
    role-manager-dialog.tsx  # role CRUD and JSON export
    role-toolbar.tsx         # bottom toolbar while editing a role
    loading-overlay.tsx
    ui/                      # the 10 vendored shadcn primitives the app uses
  lib/
    zip-to-tree.ts           # File -> FolderNode[] with JSZip
    palette.ts               # color schemes and permission colors
  store/app-store.ts         # Zustand store with localStorage persist
shared/
  types.ts                   # FolderNode, Role, Permission, LayoutType
  layout.ts                  # computeLayout(folders, rootId, type) -> nodes, edges
```

Path aliases: `@/*` is `client/src/*`, `@shared/*` is `shared/*`. They are set in both `vite.config.ts` and `tsconfig.json`; change both together.

## Architecture rules

- All layout goes through `computeLayout()` in `shared/layout.ts` (`d3.tree()` plus `d3.linkRadial` or `d3.linkVertical`).
- One store, `useAppStore`. Components read from it and never copy its state. `partialize` decides what persists: roles, theme and layout do; the loaded project does not, so closing the tab drops the ZIP.
- No `window` events or global event bus. Pass props or read the store.
- Permissions live on the role: `Role.permissions: Record<folderId, Permission>`. That shape is what export and `localStorage` round-trip.
- `zipToFolderTree` makes new folder IDs on every upload, so a persisted role's permissions don't reattach after a reload. Keying by folder path would fix it but changes the export JSON; it waits on a decision (see the roadmap), so don't change the key unasked.
- Folder and role IDs come from `crypto.randomUUID()`. Don't assume numeric IDs.
- Theme is `light` or `dark`. Adding one means extending `app-store.ts` and the CSS variables in `index.css`.
- D3 computes layout and paths; React renders the SVG. The only `d3.select` is in `tree-view.tsx` to attach d3-zoom. Don't use it to build or change DOM.
- The "Auto layout" button in settings only shows a toast. It is a known no-op, waiting on a decision; don't wire it up unasked.

## Conventions

- Prettier and ESLint use their defaults (`.prettierrc.json`, `eslint.config.js`). Don't add custom rules.
- Files in `components/ui/` are vendored shadcn and fine to edit. ESLint's react-refresh rule is off for that folder only.
- Types shared between the layout module and the UI go in `shared/types.ts`.

## Tests

- Vitest, files beside the code as `*.test.ts`. Today: `client/src/lib/zip-to-tree.test.ts` and `shared/layout.test.ts`.
- Test zips are built in memory with JSZip using `{ createFolders: false }`. Without it JSZip adds folder entries, which hides the parent-folder and junk-file logic the tests check.
- Add or update a test when you change `zipToFolderTree` or `computeLayout`.
