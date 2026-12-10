import JSZip from "jszip";
import { describe, expect, it } from "vitest";
import { zipToFolderTree } from "./zip-to-tree";

async function makeZip(
  name: string,
  entries: Record<string, string | null>,
): Promise<File> {
  const zip = new JSZip();
  for (const [path, content] of Object.entries(entries)) {
    if (content === null) zip.folder(path);
    else zip.file(path, content, { createFolders: false });
  }
  const bytes = await zip.generateAsync({ type: "uint8array" });
  return new File([bytes], name);
}

describe("zipToFolderTree", () => {
  it("builds one node per folder, rooted at the zip name", async () => {
    const file = await makeZip("project.zip", {
      "src/index.ts": "",
      "src/lib/util.ts": "",
      "docs/": null,
      "README.md": "",
    });

    const { folders, rootId, stats } = await zipToFolderTree(file);

    const root = folders.find((f) => f.id === rootId)!;
    expect(root).toMatchObject({
      name: "project",
      path: "",
      parentId: null,
      depth: 0,
    });
    expect(folders.map((f) => f.path).sort()).toEqual([
      "",
      "docs",
      "src",
      "src/lib",
    ]);
    expect(stats).toEqual({ totalFolders: 3, maxDepth: 2 });

    const byPath = new Map(folders.map((f) => [f.path, f]));
    expect(byPath.get("src/lib")!.parentId).toBe(byPath.get("src")!.id);
    expect(byPath.get("src")!.parentId).toBe(rootId);
  });

  it("creates parent folders that only appear inside file paths", async () => {
    const file = await makeZip("deep.zip", { "a/b/c/file.txt": "" });

    const { folders } = await zipToFolderTree(file);

    expect(folders.map((f) => [f.path, f.depth])).toEqual([
      ["", 0],
      ["a", 1],
      ["a/b", 2],
      ["a/b/c", 3],
    ]);
  });

  it("skips macOS and Windows junk", async () => {
    const file = await makeZip("junk.zip", {
      "__MACOSX/src/._index.ts": "",
      "empty/.DS_Store": "",
      "photos/Thumbs.db": "",
      "src/index.ts": "",
    });

    const { folders } = await zipToFolderTree(file);

    expect(folders.map((f) => f.path).sort()).toEqual(["", "src"]);
  });

  it("normalises backslashes and leading ./ or / in entry paths", async () => {
    const file = await makeZip("odd.zip", {
      "docs\\guide\\intro.md": "",
      "./src/index.ts": "",
      "/lib/util.ts": "",
    });

    const { folders } = await zipToFolderTree(file);

    expect(folders.map((f) => [f.path, f.depth]).sort()).toEqual([
      ["", 0],
      ["docs", 1],
      ["docs/guide", 2],
      ["lib", 1],
      ["src", 1],
    ]);
  });

  it("reports progress up to 100 percent", async () => {
    const file = await makeZip("p.zip", { "x/y.txt": "" });
    const percents: number[] = [];

    await zipToFolderTree(file, (p) => percents.push(p.percent));

    expect(percents.at(-1)).toBe(100);
    expect(percents).toEqual([...percents].sort((a, b) => a - b));
  });

  it("rejects files that are not .zip", async () => {
    const file = new File(["hello"], "notes.txt");
    await expect(zipToFolderTree(file)).rejects.toThrow("must be a .zip");
  });
});
