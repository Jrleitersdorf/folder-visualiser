import { useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Plus, Trash2, Edit, Check, X, FileDown } from "lucide-react";
import { useAppStore } from "@/store/app-store";
import type { Permission, Role } from "@shared/types";
import { cn } from "@/lib/utils";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onEditPermissions: (roleId: string) => void;
}

export function RoleManagerDialog({
  open,
  onOpenChange,
  onEditPermissions,
}: Props) {
  const roles = useAppStore((s) => s.roles);
  const folders = useAppStore((s) => s.folders);
  const createRole = useAppStore((s) => s.createRole);
  const updateRole = useAppStore((s) => s.updateRole);
  const deleteRole = useAppStore((s) => s.deleteRole);

  const [creating, setCreating] = useState(false);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);

  const reset = () => {
    setName("");
    setDescription("");
    setCreating(false);
    setEditingId(null);
  };

  const handleSave = () => {
    if (!name.trim()) return;
    if (editingId) {
      updateRole(editingId, {
        name: name.trim(),
        description: description.trim(),
      });
    } else {
      createRole(name.trim(), description.trim());
    }
    reset();
  };

  const startEdit = (r: Role) => {
    setEditingId(r.id);
    setName(r.name);
    setDescription(r.description);
    setCreating(true);
  };

  const summarize = (r: Role) => {
    const counts: Record<Permission, number> = {
      read_write: 0,
      read_only: 0,
      no_access: 0,
    };
    // Only count folders in the current tree; a role keeps entries from earlier uploads.
    for (const f of folders) {
      const p = r.permissions[f.id];
      if (p) counts[p]++;
    }
    const total = folders.length;
    return { counts, total };
  };

  const exportRoles = () => {
    const data = JSON.stringify({ roles, folders }, null, 2);
    const blob = new Blob([data], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `folder-visualiser-roles-${Date.now()}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(v) => {
        onOpenChange(v);
        if (!v) reset();
      }}
    >
      <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Role Manager</DialogTitle>
          <DialogDescription>
            Define roles and assign per-folder access. Click "Edit Permissions"
            to assign read/write, read-only, or no-access by clicking folders in
            the diagram.
          </DialogDescription>
        </DialogHeader>

        {creating ? (
          <div className="space-y-3 rounded-md border p-4">
            <div className="space-y-1.5">
              <Label htmlFor="role-name">Name</Label>
              <Input
                id="role-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Project Manager"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="role-desc">Description</Label>
              <Textarea
                id="role-desc"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="What this role does and what they can access"
                rows={2}
              />
            </div>
            <div className="flex justify-end gap-2">
              <Button variant="outline" size="sm" onClick={reset}>
                <X className="mr-1 h-4 w-4" /> Cancel
              </Button>
              <Button size="sm" onClick={handleSave}>
                <Check className="mr-1 h-4 w-4" />{" "}
                {editingId ? "Save" : "Create"}
              </Button>
            </div>
          </div>
        ) : (
          <div className="flex justify-between gap-2">
            <Button onClick={() => setCreating(true)} size="sm">
              <Plus className="mr-1 h-4 w-4" /> New role
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={exportRoles}
              disabled={roles.length === 0}
            >
              <FileDown className="mr-1 h-4 w-4" /> Export JSON
            </Button>
          </div>
        )}

        <div className="space-y-2">
          {roles.length === 0 && !creating && (
            <p className="rounded-md border border-dashed p-6 text-center text-sm text-muted-foreground">
              No roles yet. Create one to start assigning per-folder access.
            </p>
          )}
          {roles.map((r) => {
            const { counts, total } = summarize(r);
            return (
              <div
                key={r.id}
                className={cn(
                  "rounded-md border p-3",
                  editingId === r.id && "ring-2 ring-primary",
                )}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <div className="font-medium">{r.name}</div>
                    {r.description && (
                      <div className="text-sm text-muted-foreground">
                        {r.description}
                      </div>
                    )}
                    <div className="mt-2 flex flex-wrap gap-2 text-xs">
                      <Badge color="emerald">
                        {counts.read_write} read/write
                      </Badge>
                      <Badge color="amber">{counts.read_only} read-only</Badge>
                      <Badge color="rose">{counts.no_access} no access</Badge>
                      <Badge color="slate">
                        {total -
                          counts.read_write -
                          counts.read_only -
                          counts.no_access}{" "}
                        unassigned
                      </Badge>
                    </div>
                  </div>
                  <div className="flex shrink-0 gap-1">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        onEditPermissions(r.id);
                        onOpenChange(false);
                      }}
                      disabled={folders.length === 0}
                    >
                      Edit Permissions
                    </Button>
                    <Button
                      size="icon"
                      variant="ghost"
                      onClick={() => startEdit(r)}
                    >
                      <Edit className="h-4 w-4" />
                    </Button>
                    <Button
                      size="icon"
                      variant="ghost"
                      onClick={() => deleteRole(r.id)}
                    >
                      <Trash2 className="h-4 w-4 text-destructive" />
                    </Button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Close
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function Badge({
  color,
  children,
}: {
  color: "emerald" | "amber" | "rose" | "slate";
  children: React.ReactNode;
}) {
  const styles: Record<string, string> = {
    emerald:
      "bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-200",
    amber:
      "bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-200",
    rose: "bg-rose-100 text-rose-800 dark:bg-rose-900/40 dark:text-rose-200",
    slate: "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200",
  };
  return (
    <span className={cn("rounded px-2 py-0.5", styles[color])}>{children}</span>
  );
}
