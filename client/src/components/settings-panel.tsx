import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
} from "@/components/ui/sheet";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { Check, Sun, Moon, Network, GitBranch } from "lucide-react";
import { COLOR_SCHEMES } from "@/lib/palette";
import { useAppStore } from "@/store/app-store";
import { cn } from "@/lib/utils";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onAutoLayout: () => void;
  onClearAll: () => void;
}

export function SettingsPanel({
  open,
  onOpenChange,
  onAutoLayout,
  onClearAll,
}: Props) {
  const layoutType = useAppStore((s) => s.layoutType);
  const setLayoutType = useAppStore((s) => s.setLayoutType);
  const colorSchemeId = useAppStore((s) => s.colorSchemeId);
  const setColorSchemeId = useAppStore((s) => s.setColorSchemeId);
  const theme = useAppStore((s) => s.theme);
  const setTheme = useAppStore((s) => s.setTheme);
  const folders = useAppStore((s) => s.folders);

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="w-[380px] sm:w-[440px] overflow-y-auto">
        <SheetHeader>
          <SheetTitle>Settings</SheetTitle>
          <SheetDescription>Layout, theme, and color scheme.</SheetDescription>
        </SheetHeader>

        <div className="mt-6 space-y-6">
          {/* Layout type */}
          <section className="space-y-2">
            <Label className="text-sm font-medium">Layout</Label>
            <div className="grid grid-cols-2 gap-2">
              <Button
                variant={layoutType === "radial" ? "default" : "outline"}
                onClick={() => setLayoutType("radial")}
                className="justify-start gap-2"
              >
                <Network className="h-4 w-4" />
                Radial
              </Button>
              <Button
                variant={layoutType === "vertical" ? "default" : "outline"}
                onClick={() => setLayoutType("vertical")}
                className="justify-start gap-2"
              >
                <GitBranch className="h-4 w-4" />
                Vertical
              </Button>
            </div>
          </section>

          <Separator />

          {/* Theme */}
          <section className="space-y-2">
            <Label className="text-sm font-medium">Theme</Label>
            <div className="grid grid-cols-2 gap-2">
              <Button
                variant={theme === "light" ? "default" : "outline"}
                onClick={() => setTheme("light")}
                className="justify-start gap-2"
              >
                <Sun className="h-4 w-4" />
                Light
              </Button>
              <Button
                variant={theme === "dark" ? "default" : "outline"}
                onClick={() => setTheme("dark")}
                className="justify-start gap-2"
              >
                <Moon className="h-4 w-4" />
                Dark
              </Button>
            </div>
          </section>

          <Separator />

          {/* Color scheme */}
          <section className="space-y-3">
            <Label className="text-sm font-medium">Color Scheme</Label>
            <div className="grid grid-cols-2 gap-2">
              {COLOR_SCHEMES.map((s) => {
                const selected = s.id === colorSchemeId;
                return (
                  <button
                    key={s.id}
                    onClick={() => setColorSchemeId(s.id)}
                    className={cn(
                      "relative rounded-md border p-3 text-left transition-colors",
                      selected
                        ? "border-primary ring-2 ring-primary/30"
                        : "border-border hover:bg-muted/50",
                    )}
                  >
                    {selected && (
                      <Check className="absolute right-2 top-2 h-4 w-4 text-primary" />
                    )}
                    <div className="text-sm font-medium">{s.name}</div>
                    <div className="text-xs text-muted-foreground">
                      {s.description}
                    </div>
                    <div className="mt-2 flex gap-1">
                      {s.depthColors.map((c, i) => (
                        <div
                          key={i}
                          className="h-3 w-3 rounded-full border border-background"
                          style={{ background: c }}
                        />
                      ))}
                    </div>
                  </button>
                );
              })}
            </div>
          </section>

          <Separator />

          {/* Actions */}
          <section className="space-y-2">
            <Label className="text-sm font-medium">Actions</Label>
            <Button
              variant="outline"
              className="w-full justify-start"
              onClick={onAutoLayout}
              disabled={folders.length === 0}
            >
              Re-apply layout
            </Button>
            <Button
              variant="destructive"
              className="w-full justify-start"
              onClick={onClearAll}
              disabled={folders.length === 0}
            >
              Clear all
            </Button>
          </section>
        </div>
      </SheetContent>
    </Sheet>
  );
}
