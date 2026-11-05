"use client";

import { useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { z } from "zod";
import { Icon } from "@/components/ui/icon";
import { EmptyState } from "@/components/ui/empty-state";
import { Modal } from "@/components/ui/modal";
import { DynamicForm, type DynamicFieldConfig } from "@/components/ui/dynamic-form";
import { PageHeader } from "@/components/ui/page-header";
import {
  DataPanel,
  RowActionButton,
  StatusPill,
  TableShell,
  Th,
  tableCellClass,
  tableHeadRowClass,
  tableRowClass,
} from "@/components/ui/data-panel";
import { SelectField } from "@/components/ui/select-field";
import { Switch } from "@/components/ui/switch";
import type {
  BaseRole,
  CondominiumRole,
  PermissionCatalog,
  PermissionCatalogItem,
  PersonRole,
  RoleAssignment,
} from "@/lib/auth/types";
import {
  createRoleAction,
  deleteRoleAction,
  renameRoleAction,
  saveRolePermissionsAction,
  setPersonRoleAction,
} from "./actions";

export type RolePerson = { id: string; name: string; baseRole: PersonRole };

const BASE_ROLES: BaseRole[] = [ "admin", "guard", "owner", "resident" ];

/** One icon per classification: the four base types for system roles, and one for custom roles. */
const BASE_ROLE_ICON: Record<BaseRole, "shield-check" | "shield-user" | "house" | "user"> = {
  admin: "shield-check",
  guard: "shield-user",
  owner: "house",
  resident: "user",
};
const CUSTOM_ROLE_ICON = "sparkles" as const;

const createRoleSchema = z.object({
  name: z.string().trim().min(1, "required").max(60, "tooLong"),
  baseRole: z.enum([ "admin", "guard", "owner", "resident" ], { message: "required" }),
});
const renameRoleSchema = z.object({
  name: z.string().trim().min(1, "required").max(60, "tooLong"),
});

type CreateValues = z.infer<typeof createRoleSchema>;
type RenameValues = z.infer<typeof renameRoleSchema>;

type Modal =
  | { kind: "create" }
  | { kind: "rename"; role: CondominiumRole }
  | { kind: "permissions"; role: CondominiumRole }
  | null;

export function RolesView({
  condominiumId,
  catalog,
  initialRoles,
  initialAssignments,
  people,
}: {
  condominiumId: string;
  catalog: PermissionCatalog;
  initialRoles: CondominiumRole[];
  initialAssignments: RoleAssignment[];
  people: RolePerson[];
}) {
  const t = useTranslations("RolesPage");
  const tBase = useTranslations("RolesPage.baseRoles");
  const tModules = useTranslations("RolesPage.modules");
  const tActions = useTranslations("RolesPage.actions");
  const [ roles, setRoles ] = useState<CondominiumRole[]>(initialRoles);
  const [ assignments, setAssignments ] = useState<RoleAssignment[]>(initialAssignments);
  const [ modal, setModal ] = useState<Modal>(null);
  const [ selected, setSelected ] = useState<Set<string>>(new Set());
  const [ formError, setFormError ] = useState<string | undefined>();
  const [ listError, setListError ] = useState<string | undefined>();
  const [ isPending, startTransition ] = useTransition();

  /** Known codes get their own message; anything else falls back to the generic one. */
  const errorText = (code: string) => (t.has(`errors.${code}`) ? t(`errors.${code}`) : t("errors.INTERNAL_ERROR"));
  const roleName = (role: CondominiumRole) => (role.isSystem ? tBase(role.baseRole) : role.name);
  /** System roles show their base type's icon. Custom roles share one icon; the contract has no per-role icon. */
  const roleIcon = (role: CondominiumRole) => (role.isSystem ? BASE_ROLE_ICON[role.baseRole] : CUSTOM_ROLE_ICON);
  /** Module keys use underscores in the messages ("parking-spots" → "parking_spots"). Unknown ones show as written. */
  const moduleLabel = (module: string) => {
    const key = module.replace(/-/g, "_");
    return tModules.has(key) ? tModules(key) : module;
  };
  /** A readable label for one permission, built from its action and module, so it doesn't depend on backend text. */
  const permissionLabel = (item: PermissionCatalogItem) => `${tActions(item.action)} · ${moduleLabel(item.module)}`;

  const systemRoleFor = (base: BaseRole) => roles.find((role) => role.isSystem && role.baseRole === base);
  const roleOf = (person: RolePerson) => {
    const explicit = assignments.find((a) => a.personId === person.id);
    return explicit ? roles.find((r) => r.id === explicit.roleId) : systemRoleFor(person.baseRole);
  };

  /** Only the permissions this role's base type allows, grouped by module. */
  const groupsFor = (role: CondominiumRole) => {
    const ceiling = new Set(role.availablePermissions);
    const byModule = new Map<string, PermissionCatalogItem[]>();
    for (const item of catalog.items) {
      if (!ceiling.has(item.code)) continue;
      byModule.set(item.module, [ ...(byModule.get(item.module) ?? []), item ]);
    }
    return Array.from(byModule.entries());
  };

  const openPermissions = (role: CondominiumRole) => {
    setFormError(undefined);
    setSelected(new Set(role.permissions));
    setModal({ kind: "permissions", role });
  };

  const handleCreate = (values: CreateValues) => {
    setFormError(undefined);
    startTransition(async () => {
      const result = await createRoleAction(condominiumId, values.name, values.baseRole);
      if (result.error || !result.role) {
        setFormError(errorText(result.error ?? "INTERNAL_ERROR"));
        return;
      }
      setRoles((prev) => [ ...prev, result.role! ]);
      setModal(null);
    });
  };

  const handleRename = (role: CondominiumRole, values: RenameValues) => {
    setFormError(undefined);
    startTransition(async () => {
      const result = await renameRoleAction(condominiumId, role.id, values.name);
      if (result.error || !result.role) {
        setFormError(errorText(result.error ?? "INTERNAL_ERROR"));
        return;
      }
      const saved = result.role;
      setRoles((prev) => prev.map((r) => (r.id === saved.id ? saved : r)));
      setModal(null);
    });
  };

  const handleDelete = (role: CondominiumRole) => {
    if (!window.confirm(t("confirmDelete", { name: role.name }))) return;
    setListError(undefined);
    startTransition(async () => {
      const result = await deleteRoleAction(condominiumId, role.id);
      if (result.error) {
        setListError(errorText(result.error));
        return;
      }
      setRoles((prev) => prev.filter((r) => r.id !== role.id));
      setAssignments((prev) => prev.filter((a) => a.roleId !== role.id));
    });
  };

  const handleSavePermissions = (role: CondominiumRole) => {
    setFormError(undefined);
    startTransition(async () => {
      const permissions = Array.from(selected);
      const result = await saveRolePermissionsAction(condominiumId, role.id, permissions);
      if (result.error) {
        setFormError(errorText(result.error));
        return;
      }
      setRoles((prev) => prev.map((r) => (r.id === role.id ? { ...r, permissions } : r)));
      setModal(null);
    });
  };

  const handleAssign = (person: RolePerson, roleId: string) => {
    const base = systemRoleFor(person.baseRole);
    // Choosing the person's own system role means "no explicit role": remove the assignment.
    const target = base && roleId === base.id ? null : roleId;
    setListError(undefined);
    startTransition(async () => {
      const result = await setPersonRoleAction(condominiumId, person.id, target);
      if (result.error) {
        setListError(errorText(result.error));
        return;
      }
      setAssignments((prev) => {
        const rest = prev.filter((a) => a.personId !== person.id);
        return target ? [ ...rest, { personId: person.id, condominiumId, roleId: target, createdAt: "" } ] : rest;
      });
    });
  };

  const createFields: DynamicFieldConfig<CreateValues>[] = [
    {
      name: "name",
      label: t("form.nameLabel"),
      placeholder: t("form.namePlaceholder"),
      type: "text",
      icon: <Icon name="shield" size={18} strokeWidth={1.75} />,
    },
    {
      name: "baseRole",
      label: t("form.baseRoleLabel"),
      placeholder: t("form.baseRolePlaceholder"),
      hint: t("form.baseRoleHint"),
      type: "select",
      icon: <Icon name="layers" size={18} strokeWidth={1.75} />,
      options: BASE_ROLES.map((base) => ({ value: base, label: tBase(base) })),
    },
  ];

  const renameFields: DynamicFieldConfig<RenameValues>[] = [
    {
      name: "name",
      label: t("form.nameLabel"),
      placeholder: t("form.namePlaceholder"),
      type: "text",
      icon: <Icon name="shield" size={18} strokeWidth={1.75} />,
    },
  ];

  return (
    <div>
      <PageHeader
        icon={<Icon name="shield-check" size={28} strokeWidth={1.75} />}
        title={t("title")}
        description={t("description")}
        action={
          <RowActionButton icon="plus" tone="brand" onClick={() => setModal({ kind: "create" })} disabled={isPending}>
            {t("add")}
          </RowActionButton>
        }
      />

      {listError && (
        <p className="mb-4 rounded-pill bg-bg-danger px-4 py-2 text-xs font-medium text-text-danger">{listError}</p>
      )}

      <DataPanel>
        <div className="flex items-center gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-brand-50 text-brand-700">
            <Icon name="shield" size={18} strokeWidth={1.75} />
          </span>
          <div>
            <h2 className="font-heading text-xl font-bold text-brand-900">{t("rolesTitle")}</h2>
            <p className="text-sm text-text-secondary">{t("rolesHint")}</p>
          </div>
        </div>

        {roles.length === 0 ? (
          <EmptyState icon={<Icon name="shield" size={26} strokeWidth={1.5} />} title={t("empty")} surface="element" />
        ) : (
          <TableShell>
            <thead>
              <tr className={tableHeadRowClass}>
                <Th>{t("table.name")}</Th>
                <Th>{t("table.baseType")}</Th>
                <Th>{t("table.type")}</Th>
                <Th>{t("table.permissions")}</Th>
                <Th>{t("table.actions")}</Th>
              </tr>
            </thead>
            <tbody>
              {roles.map((role) => (
                <tr key={role.id} className={tableRowClass}>
                  <td className={tableCellClass}>
                    <span className="flex items-center gap-2 font-semibold whitespace-nowrap text-brand-900">
                      <Icon name={roleIcon(role)} size={16} strokeWidth={1.75} className="text-brand-700" />
                      {roleName(role)}
                    </span>
                  </td>
                  <td className={tableCellClass}>{tBase(role.baseRole)}</td>
                  <td className={tableCellClass}>
                    <StatusPill tone={role.isSystem ? "info" : "neutral"}>
                      {role.isSystem ? t("system") : t("custom")}
                    </StatusPill>
                  </td>
                  <td className={tableCellClass}>{t("permissionCount", { count: role.permissions.length })}</td>
                  <td className={tableCellClass}>
                    <div className="flex items-center gap-1">
                      <RowActionButton icon="shield" tone="brand" onClick={() => openPermissions(role)} disabled={isPending}>
                        {t("permissions")}
                      </RowActionButton>
                      {!role.isSystem && (
                        <button
                          type="button"
                          onClick={() => {
                            setFormError(undefined);
                            setModal({ kind: "rename", role });
                          }}
                          aria-label={t("rename")}
                          className="flex h-9 w-9 items-center justify-center rounded-full text-brand-900 transition-colors duration-150 hover:bg-brand-50 hover:text-brand-700"
                        >
                          <Icon name="pencil" size={16} strokeWidth={1.75} />
                        </button>
                      )}
                      {!role.isSystem && (
                        <button
                          type="button"
                          onClick={() => handleDelete(role)}
                          disabled={isPending}
                          aria-label={t("delete")}
                          className="flex h-9 w-9 items-center justify-center rounded-full text-brand-900 transition-colors duration-150 hover:bg-secondary-50 hover:text-secondary-700 disabled:opacity-50"
                        >
                          <Icon name="trash-2" size={16} strokeWidth={1.75} />
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </TableShell>
        )}
      </DataPanel>

      <DataPanel>
        <div className="flex items-center gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-brand-50 text-brand-700">
            <Icon name="users" size={18} strokeWidth={1.75} />
          </span>
          <div>
            <h2 className="font-heading text-xl font-bold text-brand-900">{t("assignmentsTitle")}</h2>
            <p className="text-sm text-text-secondary">{t("assignmentsHint")}</p>
          </div>
        </div>

        {people.length === 0 ? (
          <EmptyState icon={<Icon name="users" size={26} strokeWidth={1.5} />} title={t("emptyPeople")} surface="element" />
        ) : (
          <TableShell>
            <thead>
              <tr className={tableHeadRowClass}>
                <Th>{t("table.name")}</Th>
                <Th>{t("table.baseType")}</Th>
                <Th>{t("table.role")}</Th>
              </tr>
            </thead>
            <tbody>
              {people.map((person) => (
                <tr key={person.id} className={tableRowClass}>
                  <td className={tableCellClass}>
                    <span className="font-semibold whitespace-nowrap text-brand-900">{person.name}</span>
                  </td>
                  <td className={tableCellClass}>{tBase(person.baseRole)}</td>
                  <td className={tableCellClass}>
                    <div className="min-w-56">
                      <SelectField
                        label={t("assignmentsRole")}
                        variant="filter"
                        value={roleOf(person)?.id ?? ""}
                        onChange={(value) => handleAssign(person, value)}
                        options={roles.map((role) => ({ value: role.id, label: roleName(role) }))}
                      />
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </TableShell>
        )}
      </DataPanel>

      <Modal
        open={modal?.kind === "create"}
        onClose={() => setModal(null)}
        title={t("add")}
        description={t("form.createDescription")}
        icon={<Icon name="shield" size={20} strokeWidth={1.75} />}
      >
        {modal?.kind === "create" && (
          <DynamicForm
            fields={createFields}
            schema={createRoleSchema}
            onSubmit={handleCreate}
            translateError={(message) => t(`form.validation.${message}`)}
            submitLabel={t("form.submit")}
            submittingLabel={t("form.submitting")}
            pending={isPending}
            formError={formError}
          />
        )}
      </Modal>

      <Modal
        open={modal?.kind === "rename"}
        onClose={() => setModal(null)}
        title={t("rename")}
        icon={<Icon name="pencil" size={20} strokeWidth={1.75} />}
      >
        {modal?.kind === "rename" && (
          <DynamicForm
            key={modal.role.id}
            fields={renameFields}
            schema={renameRoleSchema}
            onSubmit={(values) => handleRename(modal.role, values)}
            translateError={(message) => t(`form.validation.${message}`)}
            submitLabel={t("form.saveChanges")}
            submittingLabel={t("form.submitting")}
            pending={isPending}
            formError={formError}
            defaultValues={{ name: modal.role.name }}
          />
        )}
      </Modal>

      <Modal
        open={modal?.kind === "permissions"}
        onClose={() => setModal(null)}
        title={modal?.kind === "permissions" ? roleName(modal.role) : ""}
        description={t("permissionsHint")}
        icon={<Icon name="shield" size={20} strokeWidth={1.75} />}
        size="lg"
      >
        {modal?.kind === "permissions" && (
          <div className="flex flex-col gap-5">
            <div className="grid gap-5 sm:grid-cols-2">
            {groupsFor(modal.role).map(([ module, items ]) => (
              <section key={module} className="flex flex-col gap-2 rounded-element border border-border p-4">
                <h3 className="font-semibold text-brand-900">{moduleLabel(module)}</h3>
                {items.map((item) => (
                  <div
                    key={item.code}
                    className="flex items-center justify-between gap-3 rounded-element px-2 py-2 hover:bg-surface-1"
                  >
                    <span className="text-sm text-text-primary">{permissionLabel(item)}</span>
                    <Switch
                      label={permissionLabel(item)}
                    checked={selected.has(item.code)}
                    onChange={(checked) =>
                      setSelected((prev) => {
                        const next = new Set(prev);
                        if (checked) next.add(item.code);
                        else next.delete(item.code);
                        return next;
                      })
                    }
                    />
                  </div>
                ))}
              </section>
            ))}
            </div>
            {formError && <p className="text-sm font-medium text-text-danger">{formError}</p>}
            <div className="flex justify-end">
              <RowActionButton
                icon="check"
                tone="brand"
                disabled={isPending}
                onClick={() => modal?.kind === "permissions" && handleSavePermissions(modal.role)}
              >
                {t("form.saveChanges")}
              </RowActionButton>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
