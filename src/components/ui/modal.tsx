"use client";

import { useEffect } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "motion/react";
import { Icon } from "./icon";
import { useMounted } from "./use-mounted";

export interface ModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  icon?: React.ReactNode;
  children?: React.ReactNode;
  /** `lg` for content that needs more room, such as a permission matrix. */
  size?: "md" | "lg";
}

/**
 * HabitApp's animated modal primitive — backdrop blur + scale/fade panel,
 * closes on Escape, backdrop click, or the X button. Used by quick actions
 * (and anywhere else that needs a "does something, closes itself" flow)
 * instead of navigating to a separate page.
 */
export function Modal({ open, onClose, title, description, icon, children, size = "md" }: ModalProps) {
  const mounted = useMounted();

  useEffect(() => {
    if (!open) return;

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") onClose();
    }

    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [ open, onClose ]);

  if (!mounted) return null;

  return createPortal(
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-brand-900/30 p-6 backdrop-blur-sm"
          onClick={onClose}
        >
          <motion.div
            initial={{ opacity: 0, y: 16, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.96 }}
            transition={{ duration: 0.22, ease: [ 0.22, 1, 0.36, 1 ] }}
            onClick={(event) => event.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-label={title}
            className={`flex max-h-[calc(100dvh-3rem)] w-full flex-col rounded-card bg-surface-0 p-6 shadow-[0_16px_40px_rgba(43,43,41,0.16)] ${size === "lg" ? "max-w-2xl" : "max-w-md"}`}
          >
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-center gap-3">
                {icon && (
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-element bg-brand-50 text-brand-500">
                    {icon}
                  </span>
                )}
                <div>
                  <h2 className="font-heading text-lg font-bold text-text-primary">{title}</h2>
                  {description && (
                    <p className="mt-0.5 text-sm font-normal text-text-secondary">{description}</p>
                  )}
                </div>
              </div>
              <motion.button
                type="button"
                onClick={onClose}
                whileTap={{ scale: 0.9 }}
                aria-label="Close"
                className="shrink-0 rounded-element p-1.5 text-text-secondary transition-colors hover:bg-surface-1 hover:text-text-primary"
              >
                <Icon name="x" size={18} strokeWidth={1.75} />
              </motion.button>
            </div>

            {children && <div className="mt-5 min-h-0 overflow-y-auto pr-1">{children}</div>}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body
  );
}
