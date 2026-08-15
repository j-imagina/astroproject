"use client";

import { motion } from "motion/react";
import { LayoutDashboard } from "lucide-react";

export function DashboardCard({ children }: { children: React.ReactNode }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, ease: [ 0.22, 1, 0.36, 1 ] }}
      className="mx-auto flex w-full max-w-2xl items-center justify-between rounded-card bg-surface-0 p-8 shadow-[0_8px_24px_rgba(80,147,172,0.10),0_2px_6px_rgba(80,147,172,0.06)]"
    >
      {children}
    </motion.div>
  );
}

export function DashboardIcon() {
  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.6, rotate: -8 }}
      animate={{ opacity: 1, scale: 1, rotate: 0 }}
      transition={{ duration: 0.5, delay: 0.05, ease: [ 0.22, 1, 0.36, 1 ] }}
      className="mb-4 flex h-12 w-12 items-center justify-center rounded-element bg-brand-50 text-brand-500"
    >
      <LayoutDashboard size={24} strokeWidth={1.75} />
    </motion.div>
  );
}
