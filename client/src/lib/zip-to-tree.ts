import JSZip from "jszip";
import type { FolderNode } from "@shared/types";

export interface ZipResult {
  folders: FolderNode[];
  rootId: string;
  stats: { totalFolders: number; maxDepth: number };
}

export interface ZipProgress {
  stage: "reading" | "parsing" | "building";
  message: string;
  percent: number;
}

const SKIP = /(^|\/)(__MACOSX|\.DS_Store|Thumbs\.db)(\/|$)/;

export async function zipToFolderTree(
  file: File,
  onProgress?: (p: ZipProgress) => void,
): Promise<ZipResult> {
  if (!file.name.toLowerCase().endsWith(".zip")) {
    throw new Error("File must be a .zip archive");
  }
  if (file.size > 100 * 1024 * 1024) {
    throw new Error("ZIP file is too large (max 100MB)");
  }

  onProgress?.({ stage: "reading", message: "Reading archive…", percent: 5 });
  const buf = await file.arrayBuffer();

  onProgress?.({ stage: "parsing", message: "Parsing entries…", percent: 25 });
  const zip = await new JSZip().loadAsync(buf);

  const paths = new Set<string>();
  zip.forEach((relPath, entry) => {
    // Some zip tools write backslashes or a leading "./" or "/".
    const clean = relPath
      .replace(/\\/g, "/")
      .split("/")
      .filter((part) => part && part !== ".")
      .join("/");
    if (!clean || SKIP.test(clean)) return;
    if (entry.dir) {
      paths.add(clean);
    } else {
      const parent = clean.includes("/")
        ? clean.slice(0, clean.lastIndexOf("/"))
        : "";
      if (parent) paths.add(parent);
    }
  });

  onProgress?.({
    stage: "building",
    message: "Building hierarchy…",
    percent: 70,
  });

  const rootName = file.name.replace(/\.zip$/i, "") || "root";
  const folders: FolderNode[] = [];
  const idByPath = new Map<string, string>();
  const newId = () => crypto.randomUUID();

  const rootId = newId();
  folders.push({
    id: rootId,
    name: rootName,
    path: "",
    parentId: null,
    depth: 0,
  });
  idByPath.set("", rootId);

  const ensurePath = (path: string): string => {
    if (idByPath.has(path)) return idByPath.get(path)!;
    const parts = path.split("/");
    const name = parts[parts.length - 1];
    const parentPath = parts.slice(0, -1).join("/");
    const parentId = ensurePath(parentPath);
    const id = newId();
    folders.push({ id, name, path, parentId, depth: parts.length });
    idByPath.set(path, id);
    return id;
  };

  const sorted = Array.from(paths).sort(
    (a, b) => a.split("/").length - b.split("/").length,
  );
  for (const p of sorted) ensurePath(p);

  onProgress?.({ stage: "building", message: "Done", percent: 100 });

  const maxDepth = folders.reduce((m, f) => Math.max(m, f.depth), 0);
  return {
    folders,
    rootId,
    stats: { totalFolders: folders.length - 1, maxDepth },
  };
}
