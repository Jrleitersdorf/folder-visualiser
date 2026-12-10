import { Button } from "@/components/ui/button";
import { useAppStore } from "@/store/app-store";
import type { Permission } from "@shared/types";
import { Lock, Eye, Pencil, X, Trash2 } from "lucide-react";

const PERMISSIONS: {
  value: Permission;
  label: string;
  icon: typeof Lock;
  bg: string;
}[] = [
  {
    value: "read_write",
    label: "Read / Write",
    icon: Pencil,
    bg: "bg-emerald-500 hover:bg-emerald-600",
  },
  {
    value: "read_only",
    label: "Read Only",
    icon: Eye,
    bg: "bg-amber-500 hover:bg-amber-600",
  },
  {
    value: "no_access",
    label: "No Access",
    icon: Lock,
    bg: "bg-rose-500 hover:bg-rose-600",
  },
];

interface Props {
  roleId: string;
  brushPermission: Permission;
  setBrushPermission: (p: Permission) => void;
  onClose: () => void;
}

export function RoleToolbar({
  roleId,
  brushPermission,
  setBrushPermission,
  onClose,
}: Props) {
  const role = useAppStore((s) => s.roles.find((r) => r.id === roleId));
  const folders = useAppStore((s) => s.folders);
  const setPermission = useAppStore((s) => s.setPermission);

  if (!role) return null;

  const counts = { read_write: 0, read_only: 0, no_access: 0 } as Record<
    Permission,
    number
  >;
  // Only count folders in the current tree; a role keeps entries from earlier uploads.
  for (const f of folders) {
    const p = role.permissions[f.id];
    if (p) counts[p]++;
  }
  const unassigned =
    folders.length - (counts.read_write + counts.read_only + counts.no_access);

  const clearAll = () => {
    for (const fid of Object.keys(role.permissions)) {
      setPermission(roleId, fid, null);
    }
  };

  return (
    <div className="absolute bottom-4 left-1/2 z-30 flex -translate-x-1/2 flex-wrap items-center gap-3 rounded-lg border bg-card p-3 shadow-lg">
      <div className="text-sm">
        Editing <strong>{role.name}</strong>
        <span className="ml-2 text-muted-foreground">
          {counts.read_write} R/W · {counts.read_only} RO · {counts.no_access}{" "}
          NA · {unassigned} —
        </span>
      </div>
      <div className="h-6 w-px bg-border" />
      <div className="flex gap-1">
        {PERMISSIONS.map((p) => {
          const Icon = p.icon;
          const active = brushPermission === p.value;
          return (
            <Button
              key={p.value}
              size="sm"
              onClick={() => setBrushPermission(p.value)}
              className={active ? `${p.bg} text-white` : ""}
              variant={active ? "default" : "outline"}
            >
              <Icon className="mr-1 h-4 w-4" />
              {p.label}
            </Button>
          );
        })}
      </div>
      <div className="h-6 w-px bg-border" />
      <Button size="sm" variant="outline" onClick={clearAll}>
        <Trash2 className="mr-1 h-4 w-4" />
        Reset
      </Button>
      <Button size="sm" variant="ghost" onClick={onClose}>
        <X className="mr-1 h-4 w-4" />
        Done
      </Button>
    </div>
  );
}
