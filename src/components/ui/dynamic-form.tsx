"use client";

import { useState } from "react";
import { useForm, type DefaultValues, type FieldValues, type Path, type Resolver } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { AnimatePresence, motion } from "motion/react";
import type { z } from "zod";
import { TextField } from "./text-field";
import { SelectField, type SelectFieldOption } from "./select-field";
import { DateField } from "./date-field";
import { DateRangeField } from "./date-range-field";
import { TimeField } from "./time-field";
import { FloorGridField } from "./floor-grid-field";
import { Icon } from "./icon";
import { Button, type ButtonProps } from "./button";

export interface DynamicFieldConfig<T extends FieldValues> {
  name: Path<T>;
  label: string;
  type?: "text" | "email" | "password" | "tel" | "number" | "date" | "date-range" | "time" | "select" | "floor-grid";
  icon?: React.ReactNode;
  autoComplete?: string;
  placeholder?: string;
  /** Required when type is "select". */
  options?: SelectFieldOption[];
  /** Required when type is "date-range": the field holding the end date. `name` holds the start date. */
  endName?: Path<T>;
  /** Required when type is "floor-grid" — renders floors 1..maxFloor. */
  maxFloor?: number;
  /** Groups this field into a named collapsible section instead of rendering it inline. */
  group?: string;
  /** A short note shown under the field, for rules the label alone does not explain. */
  hint?: string;
  /** Text fields only: a button shown beside the input. `onClick` receives every current form value, so it can act on other fields. */
  action?: {
    label: string;
    icon?: React.ReactNode;
    loading?: boolean;
    onClick: (values: T) => void;
  };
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
  /**
   * Pre-fills the form — pass the existing record's values for an "edit" form.
   * Takes the schema's pre-transform input shape (e.g. a numeric field backed by
   * a text input still takes a string here), not its parsed output shape.
   */
  defaultValues?: DefaultValues<z.input<Schema>>;
  /** Display label for each field group key used in `fields[].group`. Groups render as a collapsible section, collapsed by default. */
  groupLabels?: Record<string, string>;
  /** Fires after a select/date/floor-grid field's value changes — e.g. to conditionally show/hide another field, or to react to the picked value (like refetching availability once both an area and a date are set). */
  onFieldChange?: (name: Path<z.infer<Schema>>, value: string) => void;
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
  defaultValues,
  groupLabels,
  onFieldChange,
}: DynamicFormProps<Schema>) {
  type FormValues = z.infer<Schema>;

  const {
    register,
    handleSubmit,
    setValue,
    watch,
    getValues,
    trigger,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(schema) as unknown as Resolver<FormValues>,
    mode: "onChange",
    defaultValues: defaultValues as DefaultValues<FormValues> | undefined,
  });

  const [ openGroups, setOpenGroups ] = useState<Set<string>>(new Set());

  const submit = handleSubmit(async (values) => {
    await onSubmit(values as FormValues);
  });

  function renderField(field: DynamicFieldConfig<FormValues>) {
    const fieldError = errors[ field.name as keyof typeof errors ] as
      | { message?: string }
      | undefined;

    if (field.type === "select") {
      return (
        <SelectField
          key={String(field.name)}
          name={field.name}
          label={field.label}
          icon={field.icon}
          placeholder={field.placeholder}
          options={field.options ?? []}
          error={fieldError?.message ? translateError(fieldError.message) : undefined}
          value={watch(field.name)}
          onChange={(value) => {
            setValue(field.name, value as FormValues[typeof field.name], {
              shouldValidate: true,
              shouldDirty: true,
            });
            onFieldChange?.(field.name, value);
          }}
          onBlur={() => trigger(field.name)}
        />
      );
    }

    if (field.type === "date") {
      return (
        <DateField
          key={String(field.name)}
          name={field.name}
          label={field.label}
          icon={field.icon}
          placeholder={field.placeholder}
          error={fieldError?.message ? translateError(fieldError.message) : undefined}
          value={watch(field.name)}
          onChange={(value) => {
            setValue(field.name, value as FormValues[typeof field.name], {
              shouldValidate: true,
              shouldDirty: true,
            });
            onFieldChange?.(field.name, value);
          }}
          onBlur={() => trigger(field.name)}
        />
      );
    }

    if (field.type === "date-range" && field.endName) {
      const endName = field.endName;
      const endError = errors[ endName as keyof typeof errors ] as { message?: string } | undefined;
      const message = fieldError?.message ?? endError?.message;

      return (
        <DateRangeField
          key={String(field.name)}
          name={field.name}
          label={field.label}
          icon={field.icon}
          placeholder={field.placeholder}
          error={message ? translateError(message) : undefined}
          value={{
            start: watch(field.name) as string | undefined,
            end: watch(endName) as string | undefined,
          }}
          onChange={({ start, end }) => {
            setValue(field.name, (start ?? "") as FormValues[typeof field.name], {
              shouldValidate: true,
              shouldDirty: true,
            });
            setValue(endName, (end ?? "") as FormValues[typeof endName], {
              shouldValidate: true,
              shouldDirty: true,
            });
          }}
          onBlur={() => trigger([ field.name, endName ])}
        />
      );
    }

    if (field.type === "time") {
      return (
        <TimeField
          key={String(field.name)}
          name={field.name}
          label={field.label}
          icon={field.icon}
          placeholder={field.placeholder}
          error={fieldError?.message ? translateError(fieldError.message) : undefined}
          value={watch(field.name)}
          onChange={(value) => {
            setValue(field.name, value as FormValues[typeof field.name], {
              shouldValidate: true,
              shouldDirty: true,
            });
          }}
          onBlur={() => trigger(field.name)}
        />
      );
    }

    if (field.type === "floor-grid") {
      return (
        <FloorGridField
          key={String(field.name)}
          name={field.name}
          label={field.label}
          icon={field.icon}
          placeholder={field.placeholder}
          maxFloor={field.maxFloor ?? 0}
          error={fieldError?.message ? translateError(fieldError.message) : undefined}
          value={watch(field.name)}
          onChange={(value) => {
            setValue(field.name, value as FormValues[typeof field.name], {
              shouldValidate: true,
              shouldDirty: true,
            });
          }}
          onBlur={() => trigger(field.name)}
        />
      );
    }

    const textField = (
      <TextField
        key={String(field.name)}
        label={field.label}
        type={field.type === "date-range" ? undefined : field.type}
        icon={field.icon}
        autoComplete={field.autoComplete}
        placeholder={field.placeholder}
        error={fieldError?.message ? translateError(fieldError.message) : undefined}
        register={register(field.name)}
        showPasswordLabel={showPasswordLabel}
        hidePasswordLabel={hidePasswordLabel}
      />
    );

    if (!field.action) return textField;

    const { action } = field;
    return (
      <div key={String(field.name)} className="flex items-end gap-2">
        <div className="min-w-0 flex-1">{textField}</div>
        <Button
          type="button"
          intent="outline"
          size="md"
          icon={action.icon}
          loading={action.loading}
          onClick={() => action.onClick(getValues())}
        >
          {action.label}
        </Button>
      </div>
    );
  }

  const renderedGroups = new Set<string>();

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
        if (!field.group) {
          if (!field.hint) return renderField(field);
          return (
            <div key={String(field.name)} className="flex flex-col gap-1.5">
              {renderField(field)}
              <p className="text-xs text-text-secondary">{field.hint}</p>
            </div>
          );
        }
        if (renderedGroups.has(field.group)) return null;
        renderedGroups.add(field.group);

        const groupFields = fields.filter((f) => f.group === field.group);
        const isOpen = openGroups.has(field.group);

        return (
          <div key={`group-${field.group}`}>
            <button
              type="button"
              onClick={() =>
                setOpenGroups((prev) => {
                  const next = new Set(prev);
                  if (next.has(field.group!)) next.delete(field.group!);
                  else next.add(field.group!);
                  return next;
                })
              }
              aria-expanded={isOpen}
              className="flex w-full items-center justify-between gap-2 rounded-element py-2 text-left text-sm font-medium text-text-secondary transition-colors hover:text-text-primary"
            >
              {groupLabels?.[ field.group ] ?? field.group}
              <motion.span
                animate={{ rotate: isOpen ? 180 : 0 }}
                transition={{ duration: 0.15 }}
                className="text-text-secondary"
              >
                <Icon name="chevron-down" size={16} strokeWidth={1.75} />
              </motion.span>
            </button>
            <AnimatePresence initial={false}>
              {isOpen && (
                <motion.div
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: "auto", opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  transition={{ duration: 0.2, ease: [ 0.22, 1, 0.36, 1 ] }}
                  className="overflow-hidden"
                >
                  <div className="flex flex-col gap-4 pt-1 pb-1">
                    {groupFields.map((groupField) => renderField(groupField))}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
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
