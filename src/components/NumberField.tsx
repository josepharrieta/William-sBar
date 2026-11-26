"use client";

import { useRef, useState, type KeyboardEvent } from "react";
import { s } from "@/lib/style";

export function NumberField({ label, value, disabled, optional, fractional, onSave, count, stacked }: {
  label: string;
  value: number | null;
  disabled: boolean;
  optional?: boolean;
  fractional?: boolean;
  count?: boolean;
  stacked?: boolean;
  onSave: (value: number | null) => void;
}) {
  const [text, setText] = useState<string | null>(null);
  const original = useRef(value);
  const cancelled = useRef(false);

  function keyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key !== "Escape" && event.key !== "Enter") return;
    event.preventDefault();
    cancelled.current = event.key === "Escape";
    event.currentTarget.blur();
  }

  const input = <input className={count ? "big" : "inp"} style={count || stacked ? undefined : s("min-height:40px")}
    type="number" aria-label={label} min={0} step={fractional ? "any" : 1}
    value={text ?? value ?? ""} disabled={disabled}
    onFocus={() => { original.current = value; cancelled.current = false; }}
    onChange={event => setText(event.target.value)}
    onBlur={event => {
      setText(null);
      const cleaned = event.currentTarget.value.trim();
      if (cancelled.current || text === null || event.currentTarget.validity.badInput) return;
      const next = cleaned ? Number(cleaned) : null;
      if (next === original.current || (next === null && !optional)) return;
      onSave(next);
    }}
    onKeyDown={keyDown} />;
  return count ? input : <label className="lbl" style={stacked ? undefined : s("flex-direction:row;align-items:center;gap:10px")}>
    {label}{input}
  </label>;
}
