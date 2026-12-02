import { cn } from "@/lib/utils";
import { statusLabel, statusTone } from "@/lib/tramites/estados";
import type { Tramite } from "@/lib/tramites/types";

const TONES = {
  neutral: "bg-muted text-foreground ring-border",
  progress: "bg-secondary text-secondary-foreground ring-[#d9c4b0]",
  success: "bg-success/12 text-success ring-success/25",
  warning: "bg-warning/12 text-warning ring-warning/25",
  danger: "bg-destructive/10 text-destructive ring-destructive/25",
} as const;

export function StatusBadge({ tramite, className, showNumber = true }: {
  tramite: Pick<Tramite, "status" | "hold_kind">; className?: string; showNumber?: boolean;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium whitespace-nowrap ring-1 ring-inset",
        TONES[statusTone(tramite)],
        className,
      )}
    >
      {showNumber && tramite.status !== 18 && <span className="tabular-nums opacity-70">{tramite.status}.</span>}
      {statusLabel(tramite)}
    </span>
  );
}
