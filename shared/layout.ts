import * as d3 from "d3";
import type { FolderNode, LayoutType } from "./types";

export interface PositionedNode {
  id: string;
  name: string;
  parentId: string | null;
  depth: number;
  x: number;
  y: number;
  angle?: number;
}

export interface LayoutEdge {
  source: PositionedNode;
  target: PositionedNode;
}

export interface LayoutResult {
  nodes: PositionedNode[];
  edges: LayoutEdge[];
  bounds: { minX: number; maxX: number; minY: number; maxY: number };
}

interface HierNode {
  folder: FolderNode;
  children: HierNode[];
}

function buildHierarchy(
  folders: FolderNode[],
  rootId: string | null,
): HierNode | null {
  if (!rootId) return null;
  const byId = new Map(folders.map((f) => [f.id, f]));
  const root = byId.get(rootId);
  if (!root) return null;
  const childrenOf = new Map<string, FolderNode[]>();
  for (const f of folders) {
    if (!f.parentId) continue;
    if (!childrenOf.has(f.parentId)) childrenOf.set(f.parentId, []);
    childrenOf.get(f.parentId)!.push(f);
  }
  const build = (f: FolderNode): HierNode => ({
    folder: f,
    children: (childrenOf.get(f.id) ?? [])
      .slice()
      .sort((a, b) => d3.ascending(a.name, b.name))
      .map(build),
  });
  return build(root);
}

function computeBounds(nodes: PositionedNode[]) {
  if (nodes.length === 0) return { minX: 0, maxX: 0, minY: 0, maxY: 0 };
  let minX = Infinity,
    maxX = -Infinity,
    minY = Infinity,
    maxY = -Infinity;
  for (const n of nodes) {
    if (n.x < minX) minX = n.x;
    if (n.x > maxX) maxX = n.x;
    if (n.y < minY) minY = n.y;
    if (n.y > maxY) maxY = n.y;
  }
  return { minX, maxX, minY, maxY };
}

function computeRadius(folders: FolderNode[]): number {
  const perLevel = new Map<number, number>();
  for (const f of folders)
    perLevel.set(f.depth, (perLevel.get(f.depth) ?? 0) + 1);
  const maxAtLevel = Math.max(...Array.from(perLevel.values()), 1);
  const maxDepth = Math.max(...folders.map((f) => f.depth), 1);
  const minArc = 28;
  const circumferenceNeeded = maxAtLevel * minArc;
  return Math.max(260, circumferenceNeeded / (2 * Math.PI), maxDepth * 110);
}

export function layoutRadial(
  folders: FolderNode[],
  rootId: string | null,
): LayoutResult {
  const hierRoot = buildHierarchy(folders, rootId);
  if (!hierRoot)
    return {
      nodes: [],
      edges: [],
      bounds: { minX: 0, maxX: 0, minY: 0, maxY: 0 },
    };
  const radius = computeRadius(folders);
  const root = d3
    .hierarchy<HierNode>(hierRoot, (d) => d.children)
    .sort((a, b) => d3.ascending(a.data.folder.name, b.data.folder.name));
  const tree = d3
    .tree<HierNode>()
    .size([2 * Math.PI, radius])
    .separation(
      (a, b) => (a.parent === b.parent ? 1 : 2) / Math.max(a.depth, 1),
    );
  tree(root);

  const nodeById = new Map<string, PositionedNode>();
  const nodes: PositionedNode[] = [];
  root.each((d) => {
    const angle = d.x ?? 0;
    const r = d.y ?? 0;
    const pn: PositionedNode = {
      id: d.data.folder.id,
      name: d.data.folder.name,
      parentId: d.data.folder.parentId,
      depth: d.depth,
      x: Math.cos(angle - Math.PI / 2) * r,
      y: Math.sin(angle - Math.PI / 2) * r,
      angle,
    };
    nodes.push(pn);
    nodeById.set(pn.id, pn);
  });

  const edges: LayoutEdge[] = [];
  for (const n of nodes) {
    if (n.parentId && nodeById.has(n.parentId)) {
      edges.push({ source: nodeById.get(n.parentId)!, target: n });
    }
  }
  return { nodes, edges, bounds: computeBounds(nodes) };
}

export function layoutVertical(
  folders: FolderNode[],
  rootId: string | null,
): LayoutResult {
  const hierRoot = buildHierarchy(folders, rootId);
  if (!hierRoot)
    return {
      nodes: [],
      edges: [],
      bounds: { minX: 0, maxX: 0, minY: 0, maxY: 0 },
    };

  const root = d3
    .hierarchy<HierNode>(hierRoot, (d) => d.children)
    .sort((a, b) => d3.ascending(a.data.folder.name, b.data.folder.name));
  const leafCount = root.leaves().length;
  const width = Math.max(800, leafCount * 36);
  const depth = root.height;
  const height = Math.max(400, depth * 120);
  const tree = d3
    .tree<HierNode>()
    .size([width, height])
    .separation((a, b) => (a.parent === b.parent ? 1 : 1.4));
  tree(root);

  const nodeById = new Map<string, PositionedNode>();
  const nodes: PositionedNode[] = [];
  root.each((d) => {
    const pn: PositionedNode = {
      id: d.data.folder.id,
      name: d.data.folder.name,
      parentId: d.data.folder.parentId,
      depth: d.depth,
      x: (d.x ?? 0) - width / 2,
      y: d.y ?? 0,
    };
    nodes.push(pn);
    nodeById.set(pn.id, pn);
  });

  const edges: LayoutEdge[] = [];
  for (const n of nodes) {
    if (n.parentId && nodeById.has(n.parentId)) {
      edges.push({ source: nodeById.get(n.parentId)!, target: n });
    }
  }
  return { nodes, edges, bounds: computeBounds(nodes) };
}

export function computeLayout(
  folders: FolderNode[],
  rootId: string | null,
  type: LayoutType,
): LayoutResult {
  return type === "radial"
    ? layoutRadial(folders, rootId)
    : layoutVertical(folders, rootId);
}
