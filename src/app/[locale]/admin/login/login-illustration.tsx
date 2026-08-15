"use client";

import { motion } from "motion/react";

/**
 * Hand-drawn condo scene for the login panel — brand palette, no external assets.
 * Windows/clouds/sun animate in with a soft stagger for a "welcoming app" feel.
 */
export function LoginIllustration() {
  return (
    <svg
      viewBox="0 0 480 480"
      role="img"
      aria-label="Illustration of a sunny condominium building with a garden"
      className="h-full w-full max-w-md"
    >
      <defs>
        <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="var(--brand-200)" />
          <stop offset="100%" stopColor="var(--brand-50)" />
        </linearGradient>
        <linearGradient id="building" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="var(--surface-0)" />
          <stop offset="100%" stopColor="var(--brand-50)" />
        </linearGradient>
      </defs>

      <rect x="0" y="0" width="480" height="480" rx="32" fill="url(#sky)" />

      <motion.circle
        cx="380"
        cy="90"
        r="42"
        fill="var(--brand-500)"
        opacity="0.9"
        initial={{ scale: 0, opacity: 0 }}
        animate={{ scale: 1, opacity: 0.9 }}
        transition={{ duration: 0.6, ease: [ 0.22, 1, 0.36, 1 ] }}
      />

      {[
        { cx: 90, cy: 70, r: 22 },
        { cx: 130, cy: 60, r: 28 },
        { cx: 170, cy: 75, r: 20 },
      ].map((cloud, i) => (
        <motion.circle
          key={i}
          cx={cloud.cx}
          cy={cloud.cy}
          r={cloud.r}
          fill="var(--surface-0)"
          opacity="0.8"
          initial={{ opacity: 0, x: -12 }}
          animate={{ opacity: 0.8, x: 0 }}
          transition={{ duration: 0.5, delay: 0.1 + i * 0.05 }}
        />
      ))}

      <motion.g
        initial={{ opacity: 0, y: 24 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, delay: 0.2, ease: [ 0.22, 1, 0.36, 1 ] }}
      >
        <rect x="60" y="160" width="360" height="280" rx="20" fill="url(#building)" stroke="var(--brand-200)" strokeWidth="2" />

        <rect x="60" y="160" width="360" height="36" rx="20" fill="var(--brand-500)" />
        <rect x="60" y="176" width="360" height="20" fill="var(--brand-500)" />

        {[ 0, 1, 2, 3 ].map((row) =>
          [ 0, 1, 2, 3 ].map((col) => {
            const isLit = (row + col) % 3 !== 0;
            return (
              <motion.rect
                key={`${row}-${col}`}
                x={90 + col * 76}
                y={220 + row * 46}
                width="46"
                height="32"
                rx="6"
                fill={isLit ? "var(--brand-200)" : "var(--surface-0)"}
                stroke="var(--brand-500)"
                strokeWidth="1.5"
                initial={{ opacity: 0, scale: 0.7 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{
                  duration: 0.35,
                  delay: 0.35 + (row * 4 + col) * 0.03,
                  ease: [ 0.22, 1, 0.36, 1 ],
                }}
              />
            );
          })
        )}

        <rect x="220" y="360" width="40" height="80" rx="6" fill="var(--brand-700)" />
        <circle cx="252" cy="400" r="2.5" fill="var(--brand-50)" />
      </motion.g>

      <motion.path
        d="M0 440 Q 60 415 120 440 T 240 440 T 360 440 T 480 440 V480 H0 Z"
        fill="var(--brand-500)"
        opacity="0.18"
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 0.18, y: 0 }}
        transition={{ duration: 0.6, delay: 0.5 }}
      />

      <motion.g
        initial={{ opacity: 0, scale: 0.6 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.4, delay: 0.65, ease: [ 0.22, 1, 0.36, 1 ] }}
      >
        <ellipse cx="150" cy="452" rx="16" ry="6" fill="var(--brand-700)" opacity="0.25" />
        <path d="M150 452 C150 452 138 430 150 410 C162 430 150 452 150 452 Z" fill="var(--brand-500)" />
        <path d="M150 452 C150 452 142 438 150 424" stroke="var(--brand-700)" strokeWidth="2" fill="none" />
      </motion.g>

      <motion.g
        initial={{ opacity: 0, scale: 0.6 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.4, delay: 0.72, ease: [ 0.22, 1, 0.36, 1 ] }}
      >
        <ellipse cx="368" cy="456" rx="20" ry="7" fill="var(--brand-700)" opacity="0.25" />
        <path d="M368 456 C368 456 352 428 368 402 C384 428 368 456 368 456 Z" fill="var(--brand-700)" />
        <path d="M368 456 C368 456 358 440 368 420" stroke="var(--brand-900)" strokeWidth="2" fill="none" />
      </motion.g>
    </svg>
  );
}
