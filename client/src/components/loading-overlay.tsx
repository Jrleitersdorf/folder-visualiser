import { Loader2 } from "lucide-react";

interface Props {
  visible: boolean;
  message?: string;
  percent?: number;
}

export function LoadingOverlay({
  visible,
  message = "Working…",
  percent,
}: Props) {
  if (!visible) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-background/70 backdrop-blur-sm">
      <div className="flex w-80 flex-col items-center gap-4 rounded-lg border bg-card p-6 shadow-lg">
        <Loader2 className="h-10 w-10 animate-spin text-primary" />
        <div className="w-full text-center">
          <p className="text-sm font-medium">{message}</p>
          {typeof percent === "number" && (
            <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-muted">
              <div
                className="h-full bg-primary transition-all duration-200"
                style={{ width: `${Math.max(0, Math.min(100, percent))}%` }}
              />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
