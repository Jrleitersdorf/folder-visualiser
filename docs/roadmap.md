# Roadmap

## What it is for

Looking at the shape of a folder tree quickly and sketching who should be able to read or write which part of it, without uploading anything anywhere.

## Where it stands

v0.1 works end to end: ZIP in, radial or vertical tree out, roles with per-folder permissions, JSON export. Everything below is optional.

## Next goal

Make the tree easier to work with on big archives: search, filter and collapse.

## Ideas, roughly in order

- **Search, filter, collapse subtrees.** A filtered or collapsed node set in `TreeView`, and collapsed IDs in `app-store`.
- **SVG and PNG export.** Serialize the SVG and download it, or draw it to a canvas for PNG.
- **Several saved projects.** Today there is one in-memory project. A project list in `localStorage` would do.
- **ZIP parsing in a Web Worker.** Not needed for normal sizes. Move `zipToFolderTree` into a worker if big archives freeze the page.
- **Drag to reposition nodes.** An older version had it, unpersisted and buggy, so it was dropped. Rebuilding it means overriding the positions `computeLayout()` returns, per node.

## Open questions

- The "Auto layout" button does nothing but show a toast. Remove it, or make it reset any future manual positions?

## First steps to continue

Run `npm ci && npm run check`, read `AGENTS.md`, then start in `client/src/components/tree-view.tsx` and `client/src/store/app-store.ts`.
