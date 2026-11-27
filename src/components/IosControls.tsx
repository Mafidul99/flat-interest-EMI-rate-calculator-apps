import React, { useEffect, useState } from 'react';
import { Minus, Plus } from 'lucide-react';

interface SegmentedOption<T extends string> {
  value: T;
  label: string;
}

interface SegmentedControlProps<T extends string> {
  options: SegmentedOption<T>[];
  value: T;
  onChange: (value: T) => void;
  ariaLabel: string;
}

export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
  ariaLabel,
}: SegmentedControlProps<T>) {
  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      className="grid gap-1 p-1 rounded-[14px] bg-[#E5E5EA] dark:bg-[#2C2C2E]"
      style={{ gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` }}
    >
      {options.map((opt) => {
        const active = opt.value === value;
        return (
          <button
            key={opt.value}
            role="tab"
            type="button"
            aria-selected={active}
            onClick={() => onChange(opt.value)}
            className={`min-h-[40px] px-3 py-1.5 rounded-[10px] text-[13px] font-semibold tracking-tight whitespace-nowrap shrink-0 transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007AFF] ${
              active
                ? 'bg-white dark:bg-[#3A3A3C] text-[#1C1C1E] dark:text-white shadow-sm'
                : 'text-[#636366] dark:text-[#AEAEB2] hover:text-[#1C1C1E] dark:hover:text-white'
            }`}
          >
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}

interface IosSliderFieldProps {
  id: string;
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  onChange: (val: number) => void;
  prefix?: string;
  suffix?: string;
  decimals?: number;
  formatDisplay?: (val: number) => string;
  helperText?: string;
  showStepper?: boolean;
  stepperStep?: number;
  rightHeaderSlot?: React.ReactNode;
}

export function IosSliderField({
  id,
  label,
  value,
  min,
  max,
  step,
  onChange,
  prefix,
  suffix,
  decimals = 0,
  formatDisplay,
  helperText,
  showStepper = false,
  stepperStep,
  rightHeaderSlot,
}: IosSliderFieldProps) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(String(value));

  useEffect(() => {
    if (!editing) {
      setDraft(decimals > 0 ? value.toFixed(decimals) : String(Math.round(value)));
    }
  }, [value, editing, decimals]);

  const commitDraft = () => {
    setEditing(false);
    const cleaned = draft.replace(/[^0-9.]/g, '');
    const parsed = parseFloat(cleaned);
    if (!Number.isNaN(parsed)) {
      const clamped = Math.max(0, parsed);
      onChange(decimals > 0 ? Number(clamped.toFixed(decimals)) : Math.round(clamped));
    } else {
      setDraft(decimals > 0 ? value.toFixed(decimals) : String(value));
    }
  };

  const sliderVal = Math.min(max, Math.max(min, value));
  const pct = max > min ? ((sliderVal - min) / (max - min)) * 100 : 0;
  const activeStep = stepperStep ?? step;

  const handleStep = (delta: number) => {
    const next = Math.max(min, Number((value + delta).toFixed(decimals)));
    onChange(next);
  };

  return (
    <div className="py-4 px-4 sm:px-5">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
        <label htmlFor={id} className="text-[14px] font-semibold text-[#1C1C1E] dark:text-[#F5F5F7]">
          {label}
        </label>
        <div className="flex items-center gap-1.5 ml-auto">
          {rightHeaderSlot}
          {showStepper && (
            <button
              type="button"
              aria-label={`Decrease ${label}`}
              onClick={() => handleStep(-activeStep)}
              className="min-h-[44px] min-w-[44px] sm:min-h-[36px] sm:min-w-[36px] flex items-center justify-center rounded-[10px] bg-[#F2F2F7] dark:bg-[#2C2C2E] text-[#007AFF] dark:text-[#0A84FF] hover:bg-[#E5E5EA] dark:hover:bg-[#3A3A3C] active:scale-95 transition-transform focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007AFF]"
            >
              <Minus className="w-4 h-4" />
            </button>
          )}
          <div className="relative flex items-center rounded-[10px] bg-[#F2F2F7] dark:bg-[#2C2C2E] px-2.5 min-h-[40px] focus-within:ring-2 focus-within:ring-[#007AFF]">
            {prefix && (
              <span className="text-[14px] font-medium text-[#636366] dark:text-[#AEAEB2] mr-1 select-none">
                {prefix}
              </span>
            )}
            <input
              id={id}
              type="text"
              inputMode="decimal"
              value={
                editing
                  ? draft
                  : formatDisplay
                  ? formatDisplay(value)
                  : decimals > 0
                  ? value.toFixed(decimals)
                  : String(value)
              }
              onFocus={(e) => {
                setEditing(true);
                setDraft(decimals > 0 ? value.toFixed(decimals) : String(value));
                e.currentTarget.select();
              }}
              onChange={(e) => setDraft(e.target.value)}
              onBlur={commitDraft}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.currentTarget.blur();
                } else if (e.key === 'Escape') {
                  setEditing(false);
                  setDraft(decimals > 0 ? value.toFixed(decimals) : String(value));
                  e.currentTarget.blur();
                }
              }}
              className="w-24 sm:w-28 bg-transparent text-right font-mono tabular-nums text-[15px] font-semibold text-[#1C1C1E] dark:text-white focus:outline-none"
            />
            {suffix && (
              <span className="text-[13px] font-medium text-[#636366] dark:text-[#AEAEB2] ml-1 select-none">
                {suffix}
              </span>
            )}
          </div>
          {showStepper && (
            <button
              type="button"
              aria-label={`Increase ${label}`}
              onClick={() => handleStep(activeStep)}
              className="min-h-[44px] min-w-[44px] sm:min-h-[36px] sm:min-w-[36px] flex items-center justify-center rounded-[10px] bg-[#F2F2F7] dark:bg-[#2C2C2E] text-[#007AFF] dark:text-[#0A84FF] hover:bg-[#E5E5EA] dark:hover:bg-[#3A3A3C] active:scale-95 transition-transform focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007AFF]"
            >
              <Plus className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      <div className="pt-1">
        <input
          aria-label={`${label} slider`}
          type="range"
          min={min}
          max={max}
          step={step}
          value={sliderVal}
          onChange={(e) => onChange(parseFloat(e.target.value))}
          className="ios-slider"
          style={{
            background: `linear-gradient(to right, #007AFF 0%, #007AFF ${pct}%, rgba(120, 120, 128, 0.22) ${pct}%, rgba(120, 120, 128, 0.22) 100%)`,
            height: '4px',
            borderRadius: '9999px',
          }}
        />
      </div>

      <div className="flex items-center justify-between text-[11px] font-medium text-[#636366] dark:text-[#8E8E93] tabular-nums mt-1">
        <span>
          {prefix}
          {formatDisplay ? formatDisplay(min) : min}
          {suffix}
        </span>
        {helperText && <span className="text-center truncate px-2">{helperText}</span>}
        <span>
          {prefix}
          {formatDisplay ? formatDisplay(max) : max}
          {suffix}
        </span>
      </div>
    </div>
  );
}

interface BreakdownDonutProps {
  principalPct: number;
  interestPct: number;
  centerLabel: string;
  centerValue: string;
}

export function BreakdownDonut({
  principalPct,
  interestPct,
  centerLabel,
  centerValue,
}: BreakdownDonutProps) {
  const size = 156;
  const strokeWidth = 14;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;

  const safePrincipal = Math.min(100, Math.max(0, principalPct));
  const safeInterest = Math.max(0, 100 - safePrincipal);
  const principalLength = (safePrincipal / 100) * circumference;
  const interestLength = (safeInterest / 100) * circumference;

  return (
    <div className="relative flex items-center justify-center shrink-0" style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90" aria-hidden="true">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="currentColor"
          strokeWidth={strokeWidth}
          className="text-[#E5E5EA] dark:text-[#2C2C2E]"
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="#007AFF"
          strokeWidth={strokeWidth}
          strokeDasharray={`${principalLength} ${circumference}`}
          strokeDashoffset={0}
          strokeLinecap="butt"
          className="transition-all duration-200"
        />
        {safeInterest > 0.1 && (
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke="#FF9500"
            strokeWidth={strokeWidth}
            strokeDasharray={`${interestLength} ${circumference}`}
            strokeDashoffset={-principalLength}
            strokeLinecap="butt"
            className="transition-all duration-200"
          />
        )}
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-4">
        <span className="text-[11px] font-medium text-[#636366] dark:text-[#AEAEB2] leading-tight">
          {centerLabel}
        </span>
        <span className="text-[16px] font-bold font-mono tabular-nums text-[#1C1C1E] dark:text-white mt-0.5 truncate max-w-full">
          {centerValue}
        </span>
        <span className="text-[11px] font-medium text-[#636366] dark:text-[#8E8E93] tabular-nums mt-0.5">
          {interestPct.toFixed(1)}% int.
        </span>
      </div>
    </div>
  );
}
