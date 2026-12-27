import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { HelpCircle } from "lucide-react";
import { cn } from "@/lib/utils";

interface MetricCardProps {
  label: string;
  value: string;
  sublabel?: string;
  tooltip?: string;
  accent?: "default" | "success" | "warning" | "primary";
  testId?: string;
  className?: string;
}

export function MetricCard({
  label,
  value,
  sublabel,
  tooltip,
  accent = "default",
  testId,
  className,
}: MetricCardProps) {
  const colorClass = {
    default: "text-foreground",
    success: "text-emerald-600 dark:text-emerald-400",
    warning: "text-amber-600 dark:text-amber-400",
    primary: "text-primary",
  }[accent];

  return (
    <div className={cn("rounded-lg border bg-muted/30 p-3.5", className)}>
      <div className="flex items-center gap-1 text-xs font-medium text-muted-foreground">
        <span>{label}</span>
        {tooltip && (
          <Tooltip>
            <TooltipTrigger asChild>
              <button
                type="button"
                aria-label={`Info for ${label}`}
                className="hover:text-foreground transition-colors"
              >
                <HelpCircle className="h-3 w-3" />
              </button>
            </TooltipTrigger>
            <TooltipContent className="max-w-xs text-xs">
              <p>{tooltip}</p>
            </TooltipContent>
          </Tooltip>
        )}
      </div>
      <div
        className={cn("text-lg sm:text-xl font-semibold tabular-nums mt-1 break-words", colorClass)}
        data-testid={testId}
      >
        {value}
      </div>
      {sublabel && <div className="text-xs text-muted-foreground mt-0.5">{sublabel}</div>}
    </div>
  );
}
