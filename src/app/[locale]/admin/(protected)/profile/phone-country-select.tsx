"use client";

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Icon } from "@/components/ui/icon";
import { cn } from "@/lib/cn";

export type PhoneCountry = { name: string; alpha3: string; flagUrl: string; callingCode: string };

export function PhoneCountrySelect({
  countries,
  value,
  onChange,
  label,
  searchPlaceholder,
  emptyLabel,
}: {
  countries: PhoneCountry[];
  value: PhoneCountry | null;
  onChange: (country: PhoneCountry) => void;
  label: string;
  searchPlaceholder: string;
  emptyLabel: string;
}) {
  const [ open, setOpen ] = useState(false);
  const [ query, setQuery ] = useState("");
  const [ visibleCount, setVisibleCount ] = useState(15);
  const rootRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    const onPointer = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => { if (event.key === "Escape") setOpen(false); };
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    searchRef.current?.focus();
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [ open ]);

  const normalizedQuery = query.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[+()\-]/g, " ").replace(/[^\p{L}\p{N}\s]/gu, " ").replace(/\s+/g, " ").trim().toLowerCase();
  const visible = countries
    .filter((country) => {
      if (!normalizedQuery) return true;
      const tokens = normalizedQuery.split(" ");
      const searchable = `${country.name} ${country.alpha3} ${country.callingCode} +${country.callingCode}`.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
      return tokens.every((token) => searchable.includes(token));
    })
    .sort((a, b) => {
      if (!normalizedQuery) return a.name.localeCompare(b.name);
      const digits = normalizedQuery.replace(/\D/g, "");
      const codeA = a.callingCode.replace(/\D/g, "");
      const codeB = b.callingCode.replace(/\D/g, "");
      const rank = (code: string, name: string) => digits && code === digits ? 0 : digits && code.startsWith(digits) ? 1 : name.toLowerCase().startsWith(normalizedQuery) ? 2 : 3;
      return rank(codeA, a.name) - rank(codeB, b.name) || a.name.localeCompare(b.name);
    })
    .slice(0, normalizedQuery ? undefined : visibleCount);

  return (
    <div className="relative flex flex-col gap-1.5" ref={rootRef}>
      <span className="text-sm font-medium text-text-primary">{label}</span>
      <button type="button" aria-haspopup="listbox" aria-expanded={open} onClick={() => setOpen((v) => !v)} className="flex h-11 items-center justify-between gap-2 rounded-element border border-border bg-surface-0 px-3 text-sm text-text-primary outline-none transition-colors hover:border-brand-300 focus:border-brand-500 focus:shadow-focus">
        <span className="flex min-w-0 items-center gap-2">
          {value?.flagUrl ? <span aria-hidden className="h-4 w-6 rounded-sm bg-cover bg-center" style={{ backgroundImage: `url("${value.flagUrl}")` }} /> : <span aria-hidden>🌐</span>}
          <span className="truncate">{value ? `+${value.callingCode} · ${value.name}` : "—"}</span>
        </span>
        <Icon name="chevrons-up-down" size={15} strokeWidth={1.75} className="shrink-0 text-text-secondary" />
      </button>
      <AnimatePresence>
        {open && (
          <motion.div initial={{ opacity: 0, y: -5, scale: 0.99 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -5, scale: 0.99 }} transition={{ duration: 0.16 }} className="absolute top-full z-40 mt-1.5 w-full overflow-hidden rounded-element border border-border bg-surface-0 p-2 shadow-elevated">
            <div className="relative">
              <Icon name="search" size={16} strokeWidth={1.75} className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-text-secondary" />
              <input ref={searchRef} value={query} onChange={(event) => setQuery(event.target.value)} placeholder={searchPlaceholder} aria-label={searchPlaceholder} className="h-10 w-full rounded-element border border-border bg-surface-0 pr-3 pl-9 text-sm outline-none focus:border-brand-500" />
            </div>
            <div className="mt-1 max-h-60 overflow-y-auto" role="listbox" aria-label={label} onScroll={(event) => {
              const node = event.currentTarget;
              if (!normalizedQuery && node.scrollTop + node.clientHeight >= node.scrollHeight - 32) setVisibleCount((count) => Math.min(count + 15, countries.length));
            }}>
              {visible.map((country) => (
                <button key={country.alpha3} type="button" role="option" aria-selected={value?.alpha3 === country.alpha3} onClick={() => { onChange(country); setOpen(false); setQuery(""); }} className={cn("flex w-full items-center gap-2.5 rounded-md px-2.5 py-2 text-left text-sm transition-colors hover:bg-brand-50", value?.alpha3 === country.alpha3 && "bg-brand-50 font-semibold text-brand-900")}>
                  {country.flagUrl ? <span aria-hidden className="h-4 w-6 shrink-0 rounded-sm bg-cover bg-center" style={{ backgroundImage: `url("${country.flagUrl}")` }} /> : <span className="h-4 w-6 shrink-0" />}
                  <span className="min-w-0 flex-1 truncate">{country.name}</span>
                  <span className="text-xs text-text-secondary">{country.alpha3}</span>
                  <span className="w-10 text-right text-xs text-text-secondary">+{country.callingCode}</span>
                </button>
              ))}
              {visible.length === 0 && <p className="px-2.5 py-4 text-center text-sm text-text-secondary">{emptyLabel}</p>}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
