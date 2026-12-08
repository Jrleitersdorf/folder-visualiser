import { describe, expect, it } from "vitest";
import { computeLayout } from "./layout";
import type { FolderNode } from "./types";

// root
// ├── a
// │   ├── a1
// │   └── a2
// └── b
const folders: FolderNode[] = [
  { id: "root", name: "root", path: "", parentId: null, depth: 0 },
  { id: "b", name: "b", path: "b", parentId: "root", depth: 1 },
  { id: "a", name: "a", path: "a", parentId: "root", depth: 1 },
  { id: "a2", name: "a2", path: "a/a2", parentId: "a", depth: 2 },
  { id: "a1", name: "a1", path: "a/a1", parentId: "a", depth: 2 },
];

describe.each(["radial", "vertical"] as const)("computeLayout (%s)", (type) => {
  it("positions every folder once and links each child to its parent", () => {
    const { nodes, edges } = computeLayout(folders, "root", type);

    expect(nodes.map((n) => n.id).sort()).toEqual([
      "a",
      "a1",
      "a2",
      "b",
      "root",
    ]);
    expect(edges.map((e) => `${e.source.id}->${e.target.id}`).sort()).toEqual([
      "a->a1",
      "a->a2",
      "root->a",
      "root->b",
    ]);
    for (const n of nodes) {
      expect(Number.isFinite(n.x)).toBe(true);
      expect(Number.isFinite(n.y)).toBe(true);
    }
  });

  it("returns bounds that contain every node", () => {
    const { nodes, bounds } = computeLayout(folders, "root", type);

    for (const n of nodes) {
      expect(n.x).toBeGreaterThanOrEqual(bounds.minX);
      expect(n.x).toBeLessThanOrEqual(bounds.maxX);
      expect(n.y).toBeGreaterThanOrEqual(bounds.minY);
      expect(n.y).toBeLessThanOrEqual(bounds.maxY);
    }
  });

  it("returns an empty layout without a valid root", () => {
    const empty = {
      nodes: [],
      edges: [],
      bounds: { minX: 0, maxX: 0, minY: 0, maxY: 0 },
    };
    expect(computeLayout(folders, null, type)).toEqual(empty);
    expect(computeLayout(folders, "missing", type)).toEqual(empty);
  });
});

describe("computeLayout geometry", () => {
  it("radial puts the root at the centre and deeper folders further out", () => {
    const { nodes } = computeLayout(folders, "root", "radial");
    const dist = (id: string) => {
      const n = nodes.find((m) => m.id === id)!;
      return Math.hypot(n.x, n.y);
    };

    expect(dist("root")).toBeCloseTo(0);
    expect(dist("a1")).toBeGreaterThan(dist("a"));
  });

  it("vertical puts the root on top and orders siblings by name", () => {
    const { nodes } = computeLayout(folders, "root", "vertical");
    const at = (id: string) => nodes.find((n) => n.id === id)!;

    expect(at("root").y).toBe(0);
    expect(at("a").y).toBeGreaterThan(at("root").y);
    expect(at("a1").y).toBeGreaterThan(at("a").y);
    expect(at("a").x).toBeLessThan(at("b").x);
    expect(at("a1").x).toBeLessThan(at("a2").x);
  });
});
