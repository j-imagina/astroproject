"use client";

import { useMemo, useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { Link, useRouter } from "@/i18n/navigation";
import { Badge } from "@/components/ui/badge";
import { Icon } from "@/components/ui/icon";
import { Modal } from "@/components/ui/modal";
import { DynamicForm, type DynamicFieldConfig } from "@/components/ui/dynamic-form";
import { updateVehicleAction, deleteVehicleAction } from "../actions";
import { createVehicleSchema, type CreateVehicleFormValues } from "../validation";
import type { ApiErrorCode, ParkingSpot, Tower, Unit, Vehicle } from "@/lib/auth/types";

export type TowerWithUnits = { tower: Tower; units: Unit[] };
export type PersonOption = { id: string; name: string };

export function VehicleDetailView({
  vehicle: initialVehicle,
  responsiblePersonName,
  responsiblePersonContact,
  parkingSpotNumber,
  unitLabel,
  people,
  parkingSpots,
  towers,
  canUpdate,
  canDelete,
}: {
  vehicle: Vehicle;
  responsiblePersonName: string;
  responsiblePersonContact: string;
  parkingSpotNumber?: string;
  unitLabel?: string;
  people: PersonOption[];
  parkingSpots: ParkingSpot[];
  towers: TowerWithUnits[];
  canUpdate: boolean;
  canDelete: boolean;
}) {
  const t = useTranslations("VehiclesPage");
  const router = useRouter();
  const [ vehicle, setVehicle ] = useState<Vehicle>(initialVehicle);
  const [ editOpen, setEditOpen ] = useState(false);
  const [ formError, setFormError ] = useState<{ code: ApiErrorCode; fields?: string[] } | undefined>();
  const [ isPending, startTransition ] = useTransition();

  const unitOptions = useMemo(
    () =>
      towers.flatMap(({ tower, units }) =>
        units.map((unit) => ({ value: unit.id, label: `${tower.name} · ${unit.number}` }))
      ),
    [ towers ]
  );

  const handleUpdateVehicle = (values: CreateVehicleFormValues) => {
    setFormError(undefined);
    startTransition(async () => {
      const formData = new FormData();
      formData.set("licensePlate", values.licensePlate);
      if (values.parkingSpotId) formData.set("parkingSpotId", values.parkingSpotId);
      formData.set("responsiblePersonId", values.responsiblePersonId);
      if (values.unitId) formData.set("unitId", values.unitId);

      const result = await updateVehicleAction(vehicle.id, formData);
      if (result.error || !result.vehicle) {
        setFormError({ code: result.error ?? "INTERNAL_ERROR", fields: result.fields });
        return;
      }

      setVehicle(result.vehicle);
      setEditOpen(false);
      router.refresh();
    });
  };

  const handleDeleteVehicle = () => {
    if (!window.confirm(t("confirmDelete"))) return;
    startTransition(async () => {
      const result = await deleteVehicleAction(vehicle.id);
      if (result.error) return;
      router.push("/admin/vehicles");
    });
  };

  const vehicleFields: DynamicFieldConfig<CreateVehicleFormValues>[] = [
    {
      name: "licensePlate",
      label: t("form.licensePlateLabel"),
      placeholder: t("form.licensePlatePlaceholder"),
      type: "text",
      icon: <Icon name="car" size={18} strokeWidth={1.75} />,
    },
    {
      name: "responsiblePersonId",
      label: t("form.responsibleLabel"),
      placeholder: t("form.responsiblePlaceholder"),
      type: "select",
      icon: <Icon name="user" size={18} strokeWidth={1.75} />,
      options: people.map((person) => ({ value: person.id, label: person.name })),
    },
    ...(parkingSpots.length > 0
      ? [
          {
            name: "parkingSpotId" as const,
            label: t("form.parkingSpotLabel"),
            placeholder: t("form.parkingSpotPlaceholder"),
            type: "select" as const,
            icon: <Icon name="square-parking" size={18} strokeWidth={1.75} />,
            options: parkingSpots.map((spot) => ({ value: spot.id, label: spot.number })),
          },
        ]
      : []),
    ...(unitOptions.length > 0
      ? [
          {
            name: "unitId" as const,
            label: t("form.unitLabel"),
            placeholder: t("form.unitPlaceholder"),
            type: "select" as const,
            icon: <Icon name="building-2" size={18} strokeWidth={1.75} />,
            options: unitOptions,
          },
        ]
      : []),
  ];

  return (
    <div>
      <Link
        href="/admin/vehicles"
        className="inline-flex items-center gap-2 text-sm font-medium text-text-secondary transition-colors hover:text-brand-700"
      >
        <Icon name="arrow-left" size={16} strokeWidth={1.75} />
        {t("detail.backToVehicles")}
      </Link>

      <div className="mt-4 flex items-center justify-between gap-4 rounded-card bg-surface-0 p-5 shadow-[0_12px_28px_rgba(10,34,41,0.08)] ring-1 ring-border/60">
        <div className="flex items-center gap-4">
          <span className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-brand-50 text-brand-700 ring-4 ring-brand-500/10">
            <Icon name="car" size={26} strokeWidth={1.75} />
          </span>
          <div>
            <h1 className="font-heading text-2xl font-bold text-text-primary uppercase">{vehicle.licensePlate}</h1>
            <Badge tone={vehicle.isInsideCondominium ? "normal" : "neutral"}>
              {vehicle.isInsideCondominium ? t("detail.insideCondominium") : t("detail.outsideCondominium")}
            </Badge>
          </div>
        </div>

        {(canUpdate || canDelete) && (
          <div className="flex items-center gap-2">
            {canUpdate && (
              <button
                type="button"
                onClick={() => setEditOpen(true)}
                className="flex items-center gap-1.5 rounded-pill border border-secondary-500/30 bg-surface-0 px-3.5 py-2 text-sm font-medium text-secondary-700 transition-colors duration-150 hover:bg-secondary-50 hover:border-secondary-500"
              >
                <Icon name="pencil" size={14} strokeWidth={1.75} />
                {t("edit")}
              </button>
            )}
            {canDelete && (
              <button
                type="button"
                onClick={handleDeleteVehicle}
                className="flex items-center gap-1.5 rounded-pill border border-border/60 px-3.5 py-2 text-sm font-medium text-text-secondary transition-colors duration-150 hover:border-state-urgent-text hover:text-state-urgent-text"
              >
                <Icon name="trash-2" size={14} strokeWidth={1.75} />
                {t("delete")}
              </button>
            )}
          </div>
        )}
      </div>

      <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-card bg-surface-0 p-5 shadow-[0_12px_28px_rgba(10,34,41,0.08)] ring-1 ring-border/60">
          <p className="flex items-center gap-1.5 text-xs font-medium tracking-wide text-text-secondary uppercase">
            <Icon name="user" size={13} strokeWidth={2} />
            {t("detail.responsibleLabel")}
          </p>
          <p className="mt-1.5 text-sm font-bold text-text-primary">{responsiblePersonName || "—"}</p>
          {responsiblePersonContact && (
            <p className="mt-0.5 text-xs font-normal text-text-secondary">{responsiblePersonContact}</p>
          )}
        </div>

        <div className="rounded-card bg-surface-0 p-5 shadow-[0_12px_28px_rgba(10,34,41,0.08)] ring-1 ring-border/60">
          <p className="flex items-center gap-1.5 text-xs font-medium tracking-wide text-text-secondary uppercase">
            <Icon name="square-parking" size={13} strokeWidth={2} />
            {t("detail.parkingSpotLabel")}
          </p>
          <p className="mt-1.5 text-sm font-bold text-text-primary">{parkingSpotNumber ?? t("noParkingSpot")}</p>
        </div>

        <div className="rounded-card bg-surface-0 p-5 shadow-[0_12px_28px_rgba(10,34,41,0.08)] ring-1 ring-border/60">
          <p className="flex items-center gap-1.5 text-xs font-medium tracking-wide text-text-secondary uppercase">
            <Icon name="building-2" size={13} strokeWidth={2} />
            {t("detail.unitLabel")}
          </p>
          <p className="mt-1.5 text-sm font-bold text-text-primary">{unitLabel ?? "—"}</p>
        </div>
      </div>

      <Modal
        open={editOpen}
        onClose={() => setEditOpen(false)}
        title={t("editVehicle")}
        description={t("editVehicleDescription")}
        icon={<Icon name="pencil" size={20} strokeWidth={1.75} />}
      >
        <DynamicForm
          fields={vehicleFields}
          schema={createVehicleSchema}
          onSubmit={handleUpdateVehicle}
          translateError={(message) => t(`form.validation.${message}`)}
          submitLabel={t("form.saveChanges")}
          submittingLabel={t("form.submitting")}
          pending={isPending}
          formError={formError ? t(`form.errors.${formError.code}`) : undefined}
          defaultValues={{
            licensePlate: vehicle.licensePlate,
            parkingSpotId: vehicle.parkingSpotId,
            responsiblePersonId: vehicle.responsiblePersonId,
            unitId: vehicle.unitId,
          }}
        />
      </Modal>
    </div>
  );
}
