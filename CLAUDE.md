# Folder Visualiser

Upload a ZIP, render its folder hierarchy as an interactive radial or vertical tree, and assign role-based access rules (read/write, read-only, no access) per folder. Originally scaffolded in Replit — now a standalone Claude Code project.

## Stack

- **Client:** React 18 + TypeScript, Vite, Tailwind, shadcn/ui (Radix), Wouter, TanStack Query
- **Server:** Express + TypeScript (tsx in dev, esbuild bundle in prod)
- **DB:** PostgreSQL via Drizzle ORM + `@neondatabase/serverless` driver
- **ZIP parsing:** `fflate` (streamed in a Web Worker), `jszip` fallback
- **Visualisation:** custom HTML/SVG (no D3 runtime despite `d3` being installed)

## Scripts

```bash
npm install
npm run dev      # tsx server/index.ts — Express + Vite middleware on :5000
npm run build    # vite build -> dist/public, esbuild server -> dist/
npm run start    # production server
npm run check    # tsc --noEmit
npm run db:push  # drizzle-kit push (apply schema)
```

`DATABASE_URL` is required (any Postgres — Neon works out of the box). `PORT` and `HOST` override the defaults (5000 / 127.0.0.1).

## Layout

```
client/src/
  pages/home.tsx              # main orchestrator — mounts canvas, toolbars, dialogs
  components/
    diagram-canvas.tsx        # pan/zoom canvas, drag-drop, renders dots + connections
    dot-folder-renderer.tsx   # active folder renderer (HTML dots + labels)
    connection-renderer.tsx   # parent→child lines
    color-scheme-selector.tsx # theme palettes (depth-based colors)
    settings-panel.tsx        # theme + layout toggles
    file-upload.tsx           # ZIP upload UI
    loading-screen.tsx        # progress overlay during extraction
    comprehensive-role-manager.tsx  # role CRUD + permission editor
    role-creation-dialog.tsx  # dialog wrapper
    role-panel.tsx            # sidebar listing
    integrated-role-toolbar.tsx     # top-bar role controls
    role-aware-folder-renderer.tsx  # alt renderer with permission tinting
    simple-folder-renderer.tsx      # legacy renderer (still referenced by some paths)
    performance-dashboard.tsx
    ui/                       # shadcn primitives
  lib/
    zip-processor-optimized.ts      # active ZIP → folder-tree pipeline
    zip-to-folders.ts               # turns parsed tree into DB-shaped folder/connection rows
    tree-utils.ts                   # tree helpers
    performance-monitor.ts
    queryClient.ts, utils.ts
  workers/
    zip-processor.worker.ts         # off-main-thread ZIP parsing
  contexts/theme-context.tsx

server/
  index.ts           # Express boot, Vite middleware in dev, static in prod
  routes.ts          # REST API for folders, connections, roles, permissions
  storage.ts         # DatabaseStorage — Drizzle wrapper
  db.ts              # Neon pool
  vite.ts            # dev/prod HTML serving
  error-handler.ts

shared/
  schema.ts          # Drizzle tables + Zod inserts: users, folders, connections, roles, rolePermissions
  layout-algorithms.ts  # applyRadialLayout, applyVerticalLayout, processLayoutUpdate
```

## Key invariants

- **Single source of truth for layout:** `shared/layout-algorithms.ts`. Used by both the ZIP-upload path (via `DiagramCanvas` drag-drop handler) and the "Auto Layout" button. If you change how trees are positioned, change it here — nowhere else.
- **Hardcoded project ID:** everything is scoped to `projectId = "default-project"` in [home.tsx](client/src/pages/home.tsx). Schema supports multi-project; UI doesn't.
- **Roles persist in Postgres** (`roles` + `rolePermissions` tables). This is overkill for a single-user app; migrating to localStorage/IndexedDB is on the table.

## Known bugs / rough edges (year-old code, carried over from Replit)

- **Radial layout still collides** at high node counts — subtree arcs don't fully prevent label overlap despite multiple rewrites. See the collision-resolution pass in `applyRadialLayout`.
- **Three folder renderers** (`DotFolderRenderer`, `RoleAwareFolderRenderer`, `SimpleFolderRenderer`) with ~80% overlap. Only `DotFolderRenderer` is wired into `DiagramCanvas` today; the others exist but are not active.
- **Six role-UI components** with overlapping responsibilities (`RolePanel`, `ComprehensiveRoleManager`, `IntegratedRoleToolbar`, `RoleCreationDialog`, `ComprehensiveRoleTester`, `RoleAwareFolderRenderer`). Needs consolidation to 2–3 focused components.
- **`home.tsx` is 1000+ lines** — orchestrator has become a god component. Split state out.
- **Drag-drop reordering** is wired visually but not persisted to DB.
- **Export to Excel** (ExcelJS dependency) was implemented in the deleted `routes-old.ts`; the active `routes.ts` has no export endpoint.

## Conventions

- `@/*` → `client/src/*`, `@shared/*` → `shared/*` (see [vite.config.ts](vite.config.ts) + [tsconfig.json](tsconfig.json))
- Shared types between client & server live in `shared/` — import via `@shared/schema`
- API base path is `/api/*`; non-API requests fall through to Vite / static `dist/public`
- shadcn/ui components live in `client/src/components/ui/` — treat as vendored; edit freely
