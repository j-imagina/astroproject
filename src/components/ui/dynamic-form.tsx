"use client";

import { useForm, type FieldValues, type Path, type Resolver } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { motion } from "motion/react";
import type { z } from "zod";
import { TextField } from "./text-field";
import { Button, type ButtonProps } from "./button";

export interface DynamicFieldConfig<T extends FieldValues> {
  name: Path<T>;
  label: string;
  type?: "text" | "email" | "password" | "tel" | "number";
  icon?: React.ReactNode;
  autoComplete?: string;
  placeholder?: string;
}

export interface DynamicFormProps<Schema extends z.ZodType<FieldValues, FieldValues>> {
  fields: DynamicFieldConfig<z.infer<Schema>>[];
  schema: Schema;
  onSubmit: (values: z.infer<Schema>) => void | Promise<void>;
  /** Translates a zod error message identifier (e.g. "required") into display text. */
  translateError: (message: string) => string;
  submitLabel: string;
  submittingLabel?: string;
  pending?: boolean;
  showPasswordLabel?: string;
  hidePasswordLabel?: string;
  formError?: React.ReactNode;
  submitButtonProps?: Partial<ButtonProps>;
  className?: string;
}

/**
 * Renders a form from a declarative list of field configs, wiring react-hook-form +
 * zod validation automatically. Add a resource form (e.g. "register owner") by passing
 * a schema and a fields array — no manual register()/errors wiring per field.
 */
export function DynamicForm<Schema extends z.ZodType<FieldValues, FieldValues>>({
  fields,
  schema,
  onSubmit,
  translateError,
  submitLabel,
  submittingLabel,
  pending = false,
  showPasswordLabel,
  hidePasswordLabel,
  formError,
  submitButtonProps,
  className,
}: DynamicFormProps<Schema>) {
  type FormValues = z.infer<Schema>;

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(schema) as unknown as Resolver<FormValues>,
    mode: "onChange",
  });

  const submit = handleSubmit(async (values) => {
    await onSubmit(values as FormValues);
  });

  return (
    <motion.form
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35, delay: 0.25 }}
      onSubmit={submit}
      noValidate
      className={className ?? "flex flex-col gap-4"}
    >
      {fields.map((field) => {
        const fieldError = errors[ field.name as keyof typeof errors ] as
          | { message?: string }
          | undefined;

        return (
          <TextField
            key={String(field.name)}
            label={field.label}
            type={field.type}
            icon={field.icon}
            autoComplete={field.autoComplete}
            placeholder={field.placeholder}
            error={fieldError?.message ? translateError(fieldError.message) : undefined}
            register={register(field.name)}
            showPasswordLabel={showPasswordLabel}
            hidePasswordLabel={hidePasswordLabel}
          />
        );
      })}

      {formError && (
        <motion.p
          initial={{ opacity: 0, y: -4 }}
          animate={{ opacity: 1, y: 0 }}
          className="rounded-pill bg-bg-danger px-3 py-2 text-xs font-medium text-text-danger"
        >
          {formError}
        </motion.p>
      )}

      <Button
        type="submit"
        loading={pending}
        className="mt-2 w-full"
        {...submitButtonProps}
      >
        {pending ? (submittingLabel ?? submitLabel) : submitLabel}
      </Button>
    </motion.form>
  );
}
