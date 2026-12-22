import { useEffect, useRef, useState } from "react";

interface Props {
  value: string;
  onChange: (value: string) => void;
  options: string[];
  placeholder?: string;
  required?: boolean;
  disabled?: boolean;
  className?: string;
}

/**
 * Keyboard-first autocomplete combobox:
 * - Opens automatically on focus (Tab or click) when options exist
 * - Filters live as you type
 * - ArrowDown / ArrowUp navigates, Enter selects without submitting the form, Esc closes
 */
export function AutoCompleteInput({
  value,
  onChange,
  options,
  placeholder,
  required,
  disabled,
  className = "",
}: Props) {
  const [open, setOpen] = useState(false);
  const [activeIdx, setActiveIdx] = useState(0);
  const listRef = useRef<HTMLDivElement>(null);

  const q = value.trim().toLowerCase();
  const filtered = q
    ? options.filter((o) => o.toLowerCase().includes(q))
    : options;

  useEffect(() => {
    setActiveIdx(0);
  }, [value, open]);

  useEffect(() => {
    if (!open || !listRef.current) return;
    const activeEl = listRef.current.querySelector<HTMLElement>(`[data-idx="${activeIdx}"]`);
    activeEl?.scrollIntoView({ block: "nearest" });
  }, [activeIdx, open]);

  function selectOption(opt: string) {
    onChange(opt);
    setOpen(false);
  }

  return (
    <div className="relative">
      <input
        type="text"
        autoComplete="off"
        required={required}
        disabled={disabled}
        value={value}
        placeholder={placeholder}
        onFocus={() => {
          if (!disabled && options.length > 0) {
            setOpen(true);
            setActiveIdx(0);
          }
        }}
        onBlur={() => {
          setTimeout(() => setOpen(false), 120);
        }}
        onChange={(e) => {
          onChange(e.target.value);
          if (!disabled && options.length > 0) {
            setOpen(true);
          }
        }}
        onKeyDown={(e) => {
          if (disabled) return;
          if (!open) {
            if ((e.key === "ArrowDown" || e.key === "ArrowUp") && options.length > 0) {
              e.preventDefault();
              setOpen(true);
              setActiveIdx(0);
            }
            return;
          }

          if (e.key === "ArrowDown") {
            e.preventDefault();
            if (filtered.length > 0) {
              setActiveIdx((prev) => (prev + 1) % filtered.length);
            }
          } else if (e.key === "ArrowUp") {
            e.preventDefault();
            if (filtered.length > 0) {
              setActiveIdx((prev) => (prev - 1 + filtered.length) % filtered.length);
            }
          } else if (e.key === "Enter") {
            if (filtered.length > 0 && filtered[activeIdx] != null) {
              e.preventDefault();
              selectOption(filtered[activeIdx]);
            } else {
              setOpen(false);
            }
          } else if (e.key === "Escape") {
            e.preventDefault();
            setOpen(false);
          }
        }}
        className={className}
      />

      {open && !disabled && filtered.length > 0 && (
        <div
          ref={listRef}
          className="absolute left-0 right-0 top-full mt-1 z-30 bg-white border border-slate-300 rounded-lg shadow-lg max-h-48 overflow-y-auto p-1"
        >
          {filtered.map((opt, idx) => (
            <div
              key={opt}
              data-idx={idx}
              onMouseDown={(e) => {
                e.preventDefault();
                selectOption(opt);
              }}
              onMouseEnter={() => setActiveIdx(idx)}
              className={`px-2.5 py-1.5 rounded text-xs cursor-pointer flex items-center justify-between gap-2 ${
                idx === activeIdx
                  ? "bg-indigo-600 text-white font-semibold"
                  : "text-slate-700 hover:bg-slate-100"
              }`}
            >
              <span className="truncate">{opt}</span>
              {idx === activeIdx && (
                <span className="text-[10px] opacity-80 shrink-0">↵</span>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
