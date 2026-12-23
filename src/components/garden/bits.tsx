import { useEffect, useState } from "react";

import { cn } from "@/lib/utils";
import { CRITERION_TYPES, TYPE_HINTS, type CriterionType } from "@/lib/rubric";

/** A row of plain-word choices where one is picked. */
export function Choice<T extends string | number>({
  label,
  value,
  options,
  onChange,
  disabled,
}: {
  label: string;
  value: T;
  options: { value: T; label: string; title?: string }[];
  onChange: (next: T) => void;
  disabled?: boolean;
}) {
  return (
    <div role="group" aria-label={label} className="inline-flex flex-wrap gap-1 rounded-lg bg-muted p-1">
      {options.map((o) => (
        <button
          key={String(o.value)}
          type="button"
          title={o.title}
          aria-pressed={o.value === value}
          disabled={disabled}
          onClick={() => onChange(o.value)}
          className={cn(
            "cursor-pointer rounded-md px-2.5 py-1 text-sm font-medium text-muted-foreground transition-colors disabled:cursor-not-allowed disabled:opacity-60",
            o.value === value && "bg-card text-foreground shadow-xs",
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function TypeChoice({
  value,
  onChange,
  disabled,
}: {
  value: CriterionType;
  onChange: (next: CriterionType) => void;
  disabled?: boolean;
}) {
  return (
    <Choice
      label="Type"
      value={value}
      onChange={onChange}
      {...(disabled ? { disabled } : {})}
      options={CRITERION_TYPES.map((t) => ({ value: t, label: t, title: TYPE_HINTS[t] }))}
    />
  );
}

/** A whole-number box. A minus score makes a negative criterion. */
export function NumberBox({
  label,
  value,
  onChange,
  disabled,
  className,
}: {
  label: string;
  value: number;
  onChange: (next: number) => void;
  disabled?: boolean;
  className?: string;
}) {
  const [text, setText] = useState(String(value));
  useEffect(() => {
    setText((t) => (Number(t) === value && t.trim() !== "" ? t : String(value)));
  }, [value]);
  return (
    <input
      type="number"
      step={1}
      aria-label={label}
      disabled={disabled}
      value={text}
      onChange={(e) => {
        setText(e.target.value);
        const n = Number(e.target.value);
        if (e.target.value.trim() !== "" && Number.isInteger(n) && Math.abs(n) <= 1_000_000) onChange(n);
      }}
      onBlur={() => setText(String(value))}
      className={cn(
        "h-9 w-20 rounded-md border border-input bg-card px-2 text-center text-sm tabular-nums focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-60",
        value < 0 && "border-own text-own-ink",
        className,
      )}
    />
  );
}

export function HeadsUpChips({ flags }: { flags: string[] }) {
  if (!flags.length) return null;
  return (
    <p className="flex flex-wrap items-center gap-1.5 text-xs">
      <span className="font-semibold text-warn-ink">Heads-up:</span>
      {flags.map((f) => (
        <span key={f} className="rounded-full border border-warn bg-warn-soft px-2 py-0.5 text-warn-ink">
          {f}
        </span>
      ))}
    </p>
  );
}

export const textBoxClass =
  "autosize w-full resize-y rounded-md border border-input bg-card px-3 py-2 text-sm leading-relaxed focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring";
