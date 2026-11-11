"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Image from "next/image";
import { AnimatePresence, motion } from "motion/react";
import { Icon } from "@/components/ui/icon";
import { cn } from "@/lib/cn";
import { searchPhoneCountries, type PhoneCountry } from "./countries";

export function PhoneCountrySelect({
  value,
  onChange,
  label,
  searchPlaceholder,
  emptyLabel,
}: {
  value: PhoneCountry | null;
  onChange: (country: PhoneCountry) => void;
  label: string;
  searchPlaceholder: string;
  emptyLabel: string;
}) {
  const [ open, setOpen ] = useState(false);
  const [ query, setQuery ] = useState("");
  const [ countries, setCountries ] = useState<PhoneCountry[]>([]);
  const [ visibleCount, setVisibleCount ] = useState(15);
  const [ loading, setLoading ] = useState(false);
  const [ didLoad, setDidLoad ] = useState(false);
  const [ hasMore, setHasMore ] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const requestRef = useRef(0);

  const load = useCallback(async (term: string) => {
    const requestId = ++requestRef.current;
    setLoading(true);
    try {
      const result = await searchPhoneCountries(term, 0);
      if (requestId === requestRef.current) {
        setCountries(result.items);
        setVisibleCount(15);
        setHasMore(result.more);
      }
    } finally {
      if (requestId === requestRef.current) setLoading(false);
    }
  }, []);

  const loadMore = useCallback(async () => {
    if (loading || !hasMore) return;
    setLoading(true);
    try {
      const page = await searchPhoneCountries(query, countries.length);
      setCountries((current) => {
        const merged = new Map(current.map((country) => [ country.alpha3, country ]));
        page.items.forEach((country) => merged.set(country.alpha3, country));
        return [ ...merged.values() ];
      });
      setHasMore(page.more);
      setVisibleCount((count) => count + page.items.length);
    } finally {
      setLoading(false);
    }
  }, [ countries.length, hasMore, loading, query ]);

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

  useEffect(() => {
    if (!open) return;
    const timer = setTimeout(() => { void load(query); }, 250);
    return () => clearTimeout(timer);
  }, [ query, open, load ]);

  const visible = countries.slice(0, query.trim() ? countries.length : visibleCount);

  return (
    <div className="relative flex flex-col gap-1.5" ref={rootRef}>
      <span className="text-sm font-medium text-text-primary">{label}</span>
      <button type="button" aria-haspopup="listbox" aria-expanded={open} onClick={() => { setOpen((v) => !v); if (!didLoad) { setDidLoad(true); void load(""); } }} className="flex h-11 items-center justify-between gap-2 rounded-element border border-border bg-surface-0 px-3 text-sm text-text-primary outline-none transition-colors hover:border-brand-300 focus:border-brand-500 focus:shadow-focus">
        <span className="flex min-w-0 items-center gap-2">
          {value?.flagUrl ? <Image src={value.flagUrl} alt="" width={24} height={16} className="h-4 w-6 rounded-sm object-cover" /> : <span aria-hidden>🌐</span>}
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
              if (node.scrollTop + node.clientHeight >= node.scrollHeight - 32) {
                if (visibleCount < countries.length) setVisibleCount((count) => Math.min(count + 15, countries.length));
                else void loadMore();
              }
            }}>
              {visible.map((country) => (
                <button key={country.alpha3} type="button" role="option" aria-selected={value?.alpha3 === country.alpha3} onClick={() => { onChange(country); setOpen(false); setQuery(""); }} className={cn("flex w-full items-center gap-2.5 rounded-md px-2.5 py-2 text-left text-sm transition-colors hover:bg-brand-50", value?.alpha3 === country.alpha3 && "bg-brand-50 font-semibold text-brand-900")}>
                  {country.flagUrl ? <Image src={country.flagUrl} alt="" width={24} height={16} className="h-4 w-6 rounded-sm object-cover" /> : <span className="h-4 w-6" />}
                  <span className="min-w-0 flex-1 truncate">{country.name}</span>
                  <span className="text-xs text-text-secondary">{country.alpha3}</span>
                  <span className="w-10 text-right text-xs text-text-secondary">+{country.callingCode}</span>
                </button>
              ))}
              {!loading && visible.length === 0 && <p className="px-2.5 py-4 text-center text-sm text-text-secondary">{emptyLabel}</p>}
              {loading && <p className="px-2.5 py-3 text-center text-xs text-text-secondary">…</p>}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
