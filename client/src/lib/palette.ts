import type { Permission } from "@shared/types";

export interface ColorScheme {
  id: string;
  name: string;
  description: string;
  /** Per-depth dot colors. Wraps around if the tree is deeper than the array. */
  depthColors: string[];
  /** Colors used when a role is active and tinting nodes by permission. */
  permissionColors: Record<Permission | "unassigned", string>;
}

export const COLOR_SCHEMES: ColorScheme[] = [
  {
    id: "ocean",
    name: "Ocean",
    description: "Cool blues and teals",
    depthColors: [
      "#06b6d4",
      "#0ea5e9",
      "#3b82f6",
      "#6366f1",
      "#8b5cf6",
      "#10b981",
    ],
    permissionColors: {
      read_write: "#06b6d4",
      read_only: "#3b82f6",
      no_access: "#6366f1",
      unassigned: "#94a3b8",
    },
  },
  {
    id: "pastels",
    name: "Soft Pastels",
    description: "Gentle, calming hues",
    depthColors: [
      "#3b82f6",
      "#10b981",
      "#f59e0b",
      "#8b5cf6",
      "#ec4899",
      "#6366f1",
    ],
    permissionColors: {
      read_write: "#10b981",
      read_only: "#f59e0b",
      no_access: "#ef4444",
      unassigned: "#94a3b8",
    },
  },
  {
    id: "sunset",
    name: "Sunset",
    description: "Warm oranges and pinks",
    depthColors: [
      "#f97316",
      "#ef4444",
      "#ec4899",
      "#f59e0b",
      "#fb7185",
      "#f472b6",
    ],
    permissionColors: {
      read_write: "#10b981",
      read_only: "#f59e0b",
      no_access: "#ef4444",
      unassigned: "#fb923c",
    },
  },
  {
    id: "forest",
    name: "Forest",
    description: "Greens and earth tones",
    depthColors: [
      "#10b981",
      "#22c55e",
      "#eab308",
      "#f97316",
      "#8b5cf6",
      "#0ea5e9",
    ],
    permissionColors: {
      read_write: "#16a34a",
      read_only: "#ca8a04",
      no_access: "#b91c1c",
      unassigned: "#10b981",
    },
  },
  {
    id: "corporate",
    name: "Corporate",
    description: "Professional grays and blues",
    depthColors: [
      "#64748b",
      "#6366f1",
      "#3b82f6",
      "#475569",
      "#6b7280",
      "#9ca3af",
    ],
    permissionColors: {
      read_write: "#059669",
      read_only: "#2563eb",
      no_access: "#4b5563",
      unassigned: "#64748b",
    },
  },
  {
    id: "neon",
    name: "Neon",
    description: "Vibrant electric colors",
    depthColors: [
      "#8b5cf6",
      "#10b981",
      "#3b82f6",
      "#ec4899",
      "#f59e0b",
      "#06b6d4",
    ],
    permissionColors: {
      read_write: "#00cc6a",
      read_only: "#0099cc",
      no_access: "#cc0066",
      unassigned: "#8b5cf6",
    },
  },
];

export const DEFAULT_SCHEME_ID = "ocean";

export function getScheme(id: string): ColorScheme {
  return COLOR_SCHEMES.find((s) => s.id === id) ?? COLOR_SCHEMES[0];
}

export function dotColor(scheme: ColorScheme, depth: number): string {
  return scheme.depthColors[depth % scheme.depthColors.length];
}
