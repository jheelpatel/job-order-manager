import { splitDims } from "../lib/calc";

interface Props {
  value: string;
  onChange: (nextValue: string) => void;
  disabled?: boolean;
  compact?: boolean;
  required?: boolean;
}

/**
 * Reusable 2-field L × W dimension input.
 * Always stores values canonically as "<L> x <W>" (or "" when both are blank)
 * so spacing differences never create duplicate stock ledger buckets.
 */
export function DimInput({ value, onChange, disabled = false, compact = false, required = false }: Props) {
  const [l, w] = splitDims(value);

  function emit(nextL: string, nextW: string) {
    const cleanL = nextL.replace(/[xX×]/g, "").trim();
    const cleanW = nextW.replace(/[xX×]/g, "").trim();
    if (!cleanL && !cleanW) {
      onChange("");
    } else if (cleanL && cleanW) {
      onChange(`${cleanL} x ${cleanW}`);
    } else if (cleanL) {
      onChange(`${cleanL} x `);
    } else {
      onChange(` x ${cleanW}`);
    }
  }

  const inputCls = compact
    ? "w-full min-w-[44px] px-1.5 py-1 rounded border border-slate-300 text-xs font-mono text-center tabular-nums disabled:bg-slate-100"
    : "w-full px-2 py-1.5 rounded-md border border-slate-300 text-xs font-mono text-center tabular-nums disabled:bg-slate-100";

  return (
    <div className="flex items-center gap-1">
      <input
        type="text"
        autoComplete="off"
        disabled={disabled}
        required={required}
        value={l}
        onChange={(e) => emit(e.target.value, w)}
        placeholder="L"
        aria-label="Length"
        className={inputCls}
      />
      <span className="text-slate-400 font-semibold text-xs select-none">×</span>
      <input
        type="text"
        autoComplete="off"
        disabled={disabled}
        required={required}
        value={w}
        onChange={(e) => emit(l, e.target.value)}
        placeholder="W"
        aria-label="Width"
        className={inputCls}
      />
    </div>
  );
}
