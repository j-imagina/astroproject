"use client";

import { useId, useState } from "react";
import { motion } from "motion/react";
import { Icon } from "./icon";
import { cn } from "@/lib/cn";
import type { UseFormRegisterReturn } from "react-hook-form";

export interface TextFieldProps {
  label: string;
  type?: "text" | "email" | "password" | "tel" | "number" | "date" | "time";
  icon?: React.ReactNode;
  error?: string;
  autoComplete?: string;
  placeholder?: string;
  /** Inside a react-hook-form form. Use `value` and `onChange` for a field outside one. */
  register?: UseFormRegisterReturn;
  value?: string;
  onChange?: (value: string) => void;
  showPasswordLabel?: string;
  hidePasswordLabel?: string;
}

export function TextField({
  label,
  type = "text",
  icon,
  error,
  autoComplete,
  placeholder,
  register,
  value,
  onChange,
  showPasswordLabel = "Show password",
  hidePasswordLabel = "Hide password",
}: TextFieldProps) {
  const id = useId();
  const [ showPassword, setShowPassword ] = useState(false);
  const isPassword = type === "password";
  const resolvedType = isPassword ? (showPassword ? "text" : "password") : type;

  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-sm font-medium text-text-primary">
        {label}
      </label>
      <div className="relative">
        {icon && (
          <span className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-secondary-500">
            {icon}
          </span>
        )}
        <input
          id={id}
          type={resolvedType}
          autoComplete={autoComplete}
          placeholder={placeholder}
          aria-invalid={!!error}
          className={cn(
            "w-full rounded-element border bg-surface-0 py-3 text-sm text-text-primary outline-none transition-colors",
            icon ? "pl-11" : "pl-4",
            isPassword ? "pr-11" : "pr-4",
            error
              ? "border-text-danger focus:border-text-danger"
              : "border-border focus:border-brand-500 focus:shadow-focus"
          )}
          {...(register ?? { value: value ?? "", onChange: (event: React.ChangeEvent<HTMLInputElement>) => onChange?.(event.target.value) })}
        />
        {isPassword && (
          <button
            type="button"
            onClick={() => setShowPassword((v) => !v)}
            aria-label={showPassword ? hidePasswordLabel : showPasswordLabel}
            className="absolute top-1/2 right-3.5 -translate-y-1/2 text-text-secondary transition-colors hover:text-text-primary"
          >
            {showPassword ? (
              <Icon name="eye-off" size={18} strokeWidth={1.75} />
            ) : (
              <Icon name="eye" size={18} strokeWidth={1.75} />
            )}
          </button>
        )}
      </div>
      {error && (
        <motion.p
          initial={{ opacity: 0, height: 0 }}
          animate={{ opacity: 1, height: "auto" }}
          className="text-xs font-medium text-text-danger"
        >
          {error}
        </motion.p>
      )}
    </div>
  );
}
