export type Permission = "read_write" | "read_only" | "no_access";

export type LayoutType = "radial" | "vertical";

export interface FolderNode {
  id: string;
  name: string;
  path: string;
  parentId: string | null;
  depth: number;
}

export interface Role {
  id: string;
  name: string;
  description: string;
  createdAt: number;
  permissions: Record<string, Permission>;
}

export interface Project {
  folders: FolderNode[];
  rootId: string | null;
}
