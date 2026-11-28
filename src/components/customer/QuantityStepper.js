"use client";

import Icon from "@/components/Icon";

const stepButtonClass =
  "flex h-10 w-10 items-center justify-center text-ink transition-colors hover:bg-surface disabled:cursor-not-allowed disabled:text-muted disabled:opacity-40";

// − [number] + control. `value` may be a string while the customer is typing in the field.
export default function QuantityStepper({
  value,
  onChange,
  onDecrease,
  onIncrease,
  canDecrease = true,
  canIncrease = true,
  label = "Quantity",
  disabled = false,
}) {
  return (
    <div className={`inline-flex items-center overflow-hidden rounded-xl border bg-white ${disabled ? "border-line opacity-60" : "border-line"}`}>
      <button type="button" aria-label={`Decrease ${label.toLowerCase()}`} onClick={onDecrease} disabled={disabled || !canDecrease} className={stepButtonClass}>
        <Icon name="remove" className="h-[18px] w-[18px]" />
      </button>
      <input
        type="number"
        inputMode="numeric"
        min="0"
        step="1"
        aria-label={label}
        value={value}
        onChange={onChange ? (event) => onChange(event.target.value) : undefined}
        readOnly={!onChange}
        disabled={disabled}
        className="h-10 w-14 border-x border-line text-center text-sm font-semibold text-ink [appearance:textfield] focus:outline-none [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
      />
      <button type="button" aria-label={`Increase ${label.toLowerCase()}`} onClick={onIncrease} disabled={disabled || !canIncrease} className={stepButtonClass}>
        <Icon name="add" className="h-[18px] w-[18px]" />
      </button>
    </div>
  );
}
