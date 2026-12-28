"use client";

import { useLayoutEffect, useRef } from "react";
import { SlidingIndicator } from "./SlidingIndicator";

interface FilterRowProps<T extends string> {
  filters: readonly T[];
  selected: T;
  getLabel: (filter: T) => string;
  onChange: (filter: T) => void;
  className?: string;
  secondary?: boolean;
  compactGrid?: boolean;
}

function reveal(row: HTMLElement, button: HTMLElement) {
  if (row.scrollWidth <= row.clientWidth) return;
  const bounds = row.getBoundingClientRect();
  const target = button.getBoundingClientRect();
  // Keep the button clear of the edge fade without scrolling the page.
  const inset = Math.min(20, Math.max(0, (row.clientWidth - target.width) / 2));
  if (target.left < bounds.left + inset) row.scrollLeft += target.left - bounds.left - inset;
  else if (target.right > bounds.right - inset) row.scrollLeft += target.right - bounds.right + inset;
}

export function FilterRow<T extends string>({
  filters,
  selected,
  getLabel,
  onChange,
  className = "mb-3",
  secondary = false,
  compactGrid = false,
}: FilterRowProps<T>) {
  const ref = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const row = ref.current;
    if (!row) return;
    const updateEdges = () => {
      row.toggleAttribute("data-more-left", row.scrollLeft > 1);
      row.toggleAttribute("data-more-right", row.scrollWidth - row.clientWidth - row.scrollLeft > 1);
    };
    const updateLayout = () => {
      const active = row.querySelector<HTMLElement>('button:focus-visible') ??
        row.querySelector<HTMLElement>('button[aria-pressed="true"]');
      if (active) reveal(row, active);
      updateEdges();
    };
    updateLayout();
    const observer = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(updateLayout);
    observer?.observe(row);
    if (row.firstElementChild) observer?.observe(row.firstElementChild);
    row.addEventListener("scroll", updateEdges);
    return () => {
      observer?.disconnect();
      row.removeEventListener("scroll", updateEdges);
    };
  }, [filters, selected]);

  return (
    <div ref={ref} className={`m3-filter-row max-w-full overflow-x-auto ${className}`}>
      <div
        className={`m3-selection-track gap-2 pb-1 ${compactGrid ? "grid grid-cols-2 min-[390px]:flex min-[390px]:min-w-max" : "flex min-w-max"}`}
        data-selection-tone={secondary ? "tonal" : "primary"}
      >
        <SlidingIndicator value={selected} />
        {filters.map((filter) => (
          <button
            key={filter}
            type="button"
            onClick={() => onChange(filter)}
            onFocus={({ currentTarget }) => {
              if (ref.current && currentTarget.matches(":focus-visible")) reveal(ref.current, currentTarget);
            }}
            aria-pressed={selected === filter}
            data-selection-value={filter}
            className={`min-h-12 rounded-full px-4 py-2 text-sm font-semibold transition-colors ${
              selected === filter
                ? secondary
                  ? "bg-primary-600 text-white"
                  : "bg-neutral-900 text-white"
                : "bg-neutral-100 text-neutral-700 hover:bg-neutral-200"
            }`}
          >
            {getLabel(filter)}
          </button>
        ))}
      </div>
    </div>
  );
}
