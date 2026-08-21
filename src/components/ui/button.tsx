"use client";

import { forwardRef } from "react";
import { motion, type HTMLMotionProps } from "motion/react";
import { cva, type VariantProps } from "class-variance-authority";
import { Icon } from "./icon";
import { cn } from "@/lib/cn";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 rounded-element font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-60",
  {
    variants: {
      intent: {
        primary:
          "bg-brand-500 text-white shadow-[0_6px_16px_rgba(80,147,172,0.25)] hover:bg-brand-700",
        secondary: "bg-surface-1 text-text-primary hover:bg-border",
        outline: "border border-border text-text-primary hover:bg-surface-1",
        ghost: "text-text-primary hover:bg-surface-1",
        danger: "bg-text-danger text-white hover:opacity-90",
      },
      size: {
        sm: "px-4 py-2 text-xs",
        md: "px-6 py-3 text-sm",
        lg: "px-6 py-3.5 text-sm",
      },
      iconOnly: {
        true: "aspect-square p-0",
        false: "",
      },
    },
    defaultVariants: {
      intent: "primary",
      size: "md",
      iconOnly: false,
    },
  }
);

type ButtonVariantProps = VariantProps<typeof buttonVariants>;

export interface ButtonProps
  extends Omit<HTMLMotionProps<"button">, "children">,
  Pick<ButtonVariantProps, "intent" | "size"> {
  icon?: React.ReactNode;
  iconPosition?: "leading" | "trailing";
  loading?: boolean;
  /** Icon-only square button (e.g. a toolbar action) — pass `icon`, omit children. */
  iconOnly?: boolean;
  children?: React.ReactNode;
  "aria-label"?: string;
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      intent,
      size,
      icon,
      iconPosition = "leading",
      loading = false,
      iconOnly = false,
      disabled,
      className,
      children,
      ...props
    },
    ref
  ) => {
    const content = loading ? (
      <Icon name="loader-2" className="animate-spin" size={16} strokeWidth={2} />
    ) : (
      icon
    );

    return (
      <motion.button
        ref={ref}
        whileTap={disabled || loading ? undefined : { scale: 0.97 }}
        disabled={disabled || loading}
        className={cn(buttonVariants({ intent, size, iconOnly }), className)}
        {...props}
      >
        {iconPosition === "leading" && content}
        {!iconOnly && children}
        {iconPosition === "trailing" && content}
      </motion.button>
    );
  }
);

Button.displayName = "Button";
