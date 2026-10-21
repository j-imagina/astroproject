"use client";

import { createContext, useContext, useEffect, useMemo, useState } from "react";

type MobileNavContextValue = {
  open: boolean;
  setOpen: (open: boolean) => void;
};

const MobileNavContext = createContext<MobileNavContextValue>({ open: false, setOpen: () => {} });

/**
 * Shares the open/closed state of the off-canvas sidebar between the header's
 * menu button and the sidebar itself. Below `lg` the sidebar is hidden until
 * opened; at `lg` and up it is always visible and this state is ignored.
 */
export function MobileNavProvider({ children }: { children: React.ReactNode }) {
  const [ open, setOpen ] = useState(false);

  useEffect(() => {
    if (!open) return;

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }

    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [ open ]);

  const value = useMemo(() => ({ open, setOpen }), [ open ]);

  return (
    <MobileNavContext.Provider value={value}>
      {children}
      {open && (
        <div
          aria-hidden
          onClick={() => setOpen(false)}
          className="fixed inset-0 z-30 bg-brand-900/30 backdrop-blur-sm lg:hidden"
        />
      )}
    </MobileNavContext.Provider>
  );
}

export function useMobileNav() {
  return useContext(MobileNavContext);
}
