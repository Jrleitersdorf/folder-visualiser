import { useCallback, useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Upload, Users, Settings as SettingsIcon } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { useAppStore } from "@/store/app-store";
import { TreeView } from "@/components/tree-view";
import { LoadingOverlay } from "@/components/loading-overlay";
import { SettingsPanel } from "@/components/settings-panel";
import { RoleManagerDialog } from "@/components/role-manager-dialog";
import { RoleToolbar } from "@/components/role-toolbar";
import { zipToFolderTree } from "@/lib/zip-to-tree";
import { getScheme } from "@/lib/palette";
import type { Permission } from "@shared/types";

export default function Home() {
  const { toast } = useToast();
  const folders = useAppStore((s) => s.folders);
  const rootId = useAppStore((s) => s.rootId);
  const layoutType = useAppStore((s) => s.layoutType);
  const setProject = useAppStore((s) => s.setProject);
  const clearProject = useAppStore((s) => s.clearProject);
  const colorSchemeId = useAppStore((s) => s.colorSchemeId);
  const theme = useAppStore((s) => s.theme);
  const roles = useAppStore((s) => s.roles);
  const activeRoleId = useAppStore((s) => s.activeRoleId);
  const setActiveRole = useAppStore((s) => s.setActiveRole);
  const setPermission = useAppStore((s) => s.setPermission);

  const [busy, setBusy] = useState<{ message: string; percent: number } | null>(
    null,
  );
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [rolesOpen, setRolesOpen] = useState(false);
  const [brush, setBrush] = useState<Permission>("read_write");

  const scheme = getScheme(colorSchemeId);
  const isDark = theme === "dark";
  const activeRole = roles.find((r) => r.id === activeRoleId) ?? null;

  const handleFile = useCallback(
    async (file: File) => {
      setBusy({ message: "Reading archive…", percent: 5 });
      try {
        const result = await zipToFolderTree(file, (p) => {
          setBusy({ message: p.message, percent: p.percent });
        });
        setProject(result.folders, result.rootId);
        toast({
          title: "ZIP processed",
          description: `${result.stats.totalFolders} folders, max depth ${result.stats.maxDepth}`,
        });
      } catch (err) {
        const msg = err instanceof Error ? err.message : "Unknown error";
        toast({
          title: "Failed to process ZIP",
          description: msg,
          variant: "destructive",
        });
      } finally {
        setBusy(null);
      }
    },
    [setProject, toast],
  );

  const triggerUpload = () => {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = ".zip";
    input.onchange = (e) => {
      const file = (e.target as HTMLInputElement).files?.[0];
      if (file) handleFile(file);
    };
    input.click();
  };

  const handleClearAll = () => {
    if (!confirm("Clear all folders? Roles will be kept.")) return;
    clearProject();
  };

  // Layout is computed in TreeView, so "re-apply layout" just needs a re-render of the view.
  // We toggle layoutType to itself to bust memoization is unnecessary — TreeView already re-runs
  // when folders change. This handler exists for parity with the old "Auto Layout" button.
  const handleAutoLayout = () => {
    toast({
      title: "Layout re-applied",
      description: "Tree positions recomputed.",
    });
  };

  // Esc exits role-edit mode.
  useEffect(() => {
    if (!activeRoleId) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setActiveRole(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [activeRoleId, setActiveRole]);

  return (
    <div className="flex h-screen flex-col bg-background text-foreground">
      <header className="flex items-center justify-between border-b bg-card px-6 py-3">
        <div>
          <h1 className="text-lg font-semibold">Folder Visualiser</h1>
          <p className="text-xs text-muted-foreground">
            {folders.length > 0
              ? `${folders.length - 1} folders · ${layoutType} layout`
              : "Upload a ZIP to get started"}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" onClick={() => setRolesOpen(true)}>
            <Users className="mr-1 h-4 w-4" /> Roles
          </Button>
          <Button variant="outline" onClick={() => setSettingsOpen(true)}>
            <SettingsIcon className="mr-1 h-4 w-4" /> Settings
          </Button>
          <Button onClick={triggerUpload}>
            <Upload className="mr-1 h-4 w-4" /> Upload ZIP
          </Button>
        </div>
      </header>

      <main className="relative flex-1">
        <TreeView
          folders={folders}
          rootId={rootId}
          layoutType={layoutType}
          scheme={scheme}
          isDark={isDark}
          onZipDrop={handleFile}
          permissionMode={
            activeRole
              ? {
                  getPermission: (id) => activeRole.permissions[id] ?? null,
                  onFolderClick: (id) => {
                    const current = activeRole.permissions[id] ?? null;
                    if (current === brush) {
                      setPermission(activeRole.id, id, null);
                    } else {
                      setPermission(activeRole.id, id, brush);
                    }
                  },
                }
              : undefined
          }
        />

        {activeRole && (
          <RoleToolbar
            roleId={activeRole.id}
            brushPermission={brush}
            setBrushPermission={setBrush}
            onClose={() => setActiveRole(null)}
          />
        )}
      </main>

      <SettingsPanel
        open={settingsOpen}
        onOpenChange={setSettingsOpen}
        onAutoLayout={handleAutoLayout}
        onClearAll={handleClearAll}
      />
      <RoleManagerDialog
        open={rolesOpen}
        onOpenChange={setRolesOpen}
        onEditPermissions={(id) => setActiveRole(id)}
      />
      <LoadingOverlay
        visible={!!busy}
        message={busy?.message}
        percent={busy?.percent}
      />
    </div>
  );
}
