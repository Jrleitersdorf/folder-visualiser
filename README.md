# Folder Visualiser

Upload a ZIP file and explore its folder hierarchy as an interactive radial or vertical tree. Assign role-based permissions (read/write, read-only, no access) per folder and export the configuration.

## Quick start

```bash
npm install
cp .env.example .env   # then set DATABASE_URL
npm run db:push
npm run dev
```

Open http://127.0.0.1:5000.

## Scripts

- `npm run dev` — dev server (Express + Vite middleware)
- `npm run build` — production build (client → `dist/public`, server → `dist/`)
- `npm run start` — run production build
- `npm run check` — TypeScript type check
- `npm run db:push` — apply Drizzle schema to `DATABASE_URL`

## Environment

| Var | Default | Notes |
|-----|---------|-------|
| `DATABASE_URL` | _(required)_ | Postgres connection string. Neon works out of the box. |
| `PORT` | `5000` | HTTP port. |
| `HOST` | `127.0.0.1` | Bind address. |

## Project notes

See [CLAUDE.md](CLAUDE.md) for architecture, conventions, and a list of known rough edges carried over from the original Replit build.
