import * as React from "react"
import { cn } from "@/src/lib/utils"

export interface SliderProps extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'type' | 'value'> {
  label?: string;
  value: number;
  min?: number;
  max?: number;
  step?: number;
  onValueChange: (val: number) => void;
  formatValue?: (val: number) => string;
}

export function Slider({ className, id, label, value, min = 0, max = 100, step = 1, onValueChange, formatValue, ...props }: SliderProps) {
  const clampedRatio = max > min ? Math.min(Math.max((value - min) / (max - min), 0), 1) : 0;
  const percentage = clampedRatio * 100;
  const displayValue = formatValue ? formatValue(value) : value;
  const labelId = id ? `${id}-label` : undefined;

  return (
    <div className={cn("group/slider flex flex-col gap-3", className)}>
      {label && (
        <div className="flex justify-between items-center text-sm font-medium text-[#d8dcf0]">
          <label htmlFor={id} id={labelId}>
            {label}
          </label>
          <span className="text-neu-accent-bright tabular-nums font-mono text-xs bg-violet-500/10 border border-violet-400/25 px-2 py-0.5 rounded-md shadow-[0_0_10px_rgba(168,85,247,0.12)]">
            {displayValue}
          </span>
        </div>
      )}
      <div className="relative h-11 w-full flex items-center">
        <div className="absolute inset-x-0 h-2.5 rounded-full bg-[#101220] shadow-neu-pressed-sm border border-violet-300/15" />

        <div
          className="absolute h-2 left-0.5 rounded-full cyber-flow-bar shadow-[0_0_14px_rgba(168,85,247,0.72)] transition-[width] duration-75"
          style={{ width: `max(0px, calc(${percentage}% - 4px))` }}
        />

        <input
          id={id}
          type="range"
          min={min}
          max={max}
          step={step}
          value={value}
          aria-labelledby={labelId}
          aria-label={label ? undefined : 'Adjust value'}
          onChange={(e) => onValueChange(Number(e.target.value))}
          className="peer absolute inset-0 z-10 h-full w-full opacity-0 cursor-pointer touch-none focus:outline-none"
          {...props}
        />

        <div
          className="pointer-events-none absolute h-6 w-6 rounded-full bg-gradient-to-b from-[#3b3f63] to-[#1e2135] shadow-neu-sm border border-violet-300/60 flex items-center justify-center transition-[transform,border-color,box-shadow] duration-150 group-hover/slider:scale-110 group-hover/slider:border-fuchsia-300 group-hover/slider:shadow-[0_0_16px_rgba(192,132,252,0.7)] peer-focus-visible:scale-110 peer-focus-visible:ring-2 peer-focus-visible:ring-violet-400 peer-focus-visible:ring-offset-2 peer-focus-visible:ring-offset-[#17192b]"
          style={{ left: `calc(${percentage}% - 12px)` }}
        >
          <div className="h-2 w-2 rounded-full bg-violet-100 shadow-[0_0_10px_#e879f9]" />
        </div>
      </div>
    </div>
  )
}
