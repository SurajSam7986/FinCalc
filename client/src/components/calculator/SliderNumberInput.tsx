import { useEffect, useState } from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Slider } from "@/components/ui/slider";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { HelpCircle } from "lucide-react";
import { clamp } from "@shared/finance";

interface SliderNumberInputProps {
  id: string;
  label: string;
  tooltip?: string;
  value: number;
  onChange: (value: number) => void;
  min: number;
  max: number;
  step?: number;
  sliderMin?: number;
  sliderMax?: number;
  sliderStep?: number;
  prefix?: React.ReactNode;
  suffix?: string;
  minLabel?: string;
  maxLabel?: string;
  integer?: boolean;
  testId?: string;
  hideSlider?: boolean;
  compact?: boolean;
}

export function SliderNumberInput({
  id,
  label,
  tooltip,
  value,
  onChange,
  min,
  max,
  step = 1,
  sliderMin,
  sliderMax,
  sliderStep,
  prefix,
  suffix,
  minLabel,
  maxLabel,
  integer = false,
  testId,
  hideSlider = false,
  compact = false,
}: SliderNumberInputProps) {
  const [draft, setDraft] = useState(String(value));
  const [focused, setFocused] = useState(false);

  // Sync draft whenever external value changes (slider drag, reset, load scenario)
  useEffect(() => {
    if (!focused) {
      setDraft(String(value));
    }
  }, [value, focused]);

  const sMin = sliderMin ?? min;
  const sMax = Math.max(sMin, sliderMax ?? max);
  const sStep = sliderStep ?? step;
  const clampedSliderVal = clamp(value, sMin, sMax);

  const handleTextChange = (raw: string) => {
    setDraft(raw);
    if (raw.trim() === "" || raw === "-" || raw === ".") return;
    const num = Number(raw);
    if (!Number.isFinite(num)) return;
    const normalized = integer ? Math.round(num) : num;
    onChange(clamp(normalized, min, max));
  };

  const handleBlur = () => {
    setFocused(false);
    const num = Number(draft);
    const finalVal = Number.isFinite(num)
      ? clamp(integer ? Math.round(num) : num, min, max)
      : min;
    onChange(finalVal);
    setDraft(String(finalVal));
  };

  return (
    <div className="space-y-2.5 min-w-0">
      <div
        className={
          compact
            ? "flex flex-col gap-1.5"
            : "flex items-center justify-between gap-3 flex-wrap"
        }
      >
        <div className="flex items-center gap-1.5 min-w-0">
          <Label htmlFor={id} className={compact ? "text-xs font-medium leading-snug" : "text-sm font-medium leading-tight"}>
            {label}
          </Label>
          {tooltip && (
            <Tooltip>
              <TooltipTrigger asChild>
                <button
                  type="button"
                  aria-label={`Help for ${label}`}
                  className="text-muted-foreground hover:text-foreground transition-colors shrink-0"
                >
                  <HelpCircle className="h-3.5 w-3.5" />
                </button>
              </TooltipTrigger>
              <TooltipContent className="max-w-xs text-xs">
                <p>{tooltip}</p>
              </TooltipContent>
            </Tooltip>
          )}
        </div>
        <div className={compact ? "flex items-center gap-1.5 w-full" : "flex items-center gap-1.5 shrink-0"}>
          {prefix && <span className="text-muted-foreground shrink-0">{prefix}</span>}
          <Input
            id={id}
            type="number"
            inputMode={integer ? "numeric" : "decimal"}
            value={draft}
            min={min}
            max={max}
            step={step}
            onFocus={() => setFocused(true)}
            onBlur={handleBlur}
            onChange={(e) => handleTextChange(e.target.value)}
            className={
              compact
                ? "w-full text-right tabular-nums h-9"
                : "w-28 sm:w-32 text-right tabular-nums h-9"
            }
            data-testid={testId ? `input-${testId}` : undefined}
          />
          {suffix && (
            <span className="text-xs font-medium text-muted-foreground shrink-0">
              {suffix}
            </span>
          )}
        </div>
      </div>

      {!hideSlider && sMax > sMin && (
        <>
          <Slider
            value={[clampedSliderVal]}
            onValueChange={([val]) => {
              const next = clamp(integer ? Math.round(val) : val, min, max);
              onChange(next);
              setDraft(String(next));
            }}
            min={sMin}
            max={sMax}
            step={sStep}
            aria-label={label}
            data-testid={testId ? `slider-${testId}` : undefined}
          />
          {(minLabel || maxLabel) && (
            <div className="flex justify-between text-xs text-muted-foreground tabular-nums">
              <span>{minLabel}</span>
              <span>{maxLabel}</span>
            </div>
          )}
        </>
      )}
    </div>
  );
}
