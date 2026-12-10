import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { FolderNode, Role, Permission, LayoutType } from "@shared/types";

interface AppState {
  folders: FolderNode[];
  rootId: string | null;
  roles: Role[];
  layoutType: LayoutType;
  colorSchemeId: string;
  theme: "light" | "dark";
  activeRoleId: string | null;

  setProject: (folders: FolderNode[], rootId: string | null) => void;
  clearProject: () => void;

  setLayoutType: (t: LayoutType) => void;
  setColorSchemeId: (id: string) => void;
  setTheme: (t: "light" | "dark") => void;

  createRole: (name: string, description: string) => Role;
  updateRole: (
    id: string,
    patch: Partial<Pick<Role, "name" | "description">>,
  ) => void;
  deleteRole: (id: string) => void;
  setPermission: (
    roleId: string,
    folderId: string,
    permission: Permission | null,
  ) => void;
  setActiveRole: (id: string | null) => void;
}

export const useAppStore = create<AppState>()(
  persist(
    (set) => ({
      folders: [],
      rootId: null,
      roles: [],
      layoutType: "radial",
      colorSchemeId: "ocean",
      theme: "light",
      activeRoleId: null,

      setProject: (folders, rootId) => set({ folders, rootId }),
      clearProject: () =>
        set({ folders: [], rootId: null, activeRoleId: null }),

      setLayoutType: (layoutType) => set({ layoutType }),
      setColorSchemeId: (colorSchemeId) => set({ colorSchemeId }),
      setTheme: (theme) => set({ theme }),

      createRole: (name, description) => {
        const role: Role = {
          id: crypto.randomUUID(),
          name,
          description,
          createdAt: Date.now(),
          permissions: {},
        };
        set((s) => ({ roles: [...s.roles, role] }));
        return role;
      },
      updateRole: (id, patch) =>
        set((s) => ({
          roles: s.roles.map((r) => (r.id === id ? { ...r, ...patch } : r)),
        })),
      deleteRole: (id) =>
        set((s) => ({
          roles: s.roles.filter((r) => r.id !== id),
          activeRoleId: s.activeRoleId === id ? null : s.activeRoleId,
        })),
      setPermission: (roleId, folderId, permission) =>
        set((s) => ({
          roles: s.roles.map((r) => {
            if (r.id !== roleId) return r;
            const next = { ...r.permissions };
            if (permission === null) delete next[folderId];
            else next[folderId] = permission;
            return { ...r, permissions: next };
          }),
        })),
      setActiveRole: (activeRoleId) => set({ activeRoleId }),
    }),
    {
      name: "folder-visualiser",
      partialize: (s) => ({
        roles: s.roles,
        layoutType: s.layoutType,
        colorSchemeId: s.colorSchemeId,
        theme: s.theme,
      }),
    },
  ),
);
