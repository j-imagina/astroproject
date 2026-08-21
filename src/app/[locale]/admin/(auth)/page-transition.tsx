"use client";

import { AnimatePresence, motion } from "motion/react";
import { usePathname } from "@/i18n/navigation";

/**
 * Cross-page transition for the auth route group (login/register/claim/
 * forgot-password/reset-password) — keyed on pathname so switching between
 * them fades+slides the outgoing page out before the incoming one's own
 * entrance animation (each page's `motion.main` card) plays.
 */
export function PageTransition({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();

  return (
    <AnimatePresence mode="wait" initial={false}>
      <motion.div
        key={pathname}
        initial={{ opacity: 0, x: 16 }}
        animate={{ opacity: 1, x: 0 }}
        exit={{ opacity: 0, x: -16 }}
        transition={{ duration: 0.25, ease: [ 0.22, 1, 0.36, 1 ] }}
        className="flex w-full items-center justify-center"
      >
        {children}
      </motion.div>
    </AnimatePresence>
  );
}
