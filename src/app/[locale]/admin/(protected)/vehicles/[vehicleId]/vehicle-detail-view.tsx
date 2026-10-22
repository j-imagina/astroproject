"use client";

import { useMemo, useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { useRouter } from "@/i18n/navigation";
import { Icon } from "@/components/ui/icon";
import { Modal } from "@/components/ui/modal";
import { PageHeader } from "@/components/ui/page-header";
import { Avatar, RowActionButton, StatusPill } from "@/components/ui/data-panel";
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
      <PageHeader
        backHref="/admin/vehicles"
        backLabel={t("detail.backToVehicles")}
        icon={<Icon name="car" size={28} strokeWidth={1.75} />}
        title={<span className="uppercase">{vehicle.licensePlate}</span>}
        badge={
          <StatusPill tone={vehicle.isInsideCondominium ? "normal" : "neutral"}>
            {vehicle.isInsideCondominium ? t("detail.insideCondominium") : t("detail.outsideCondominium")}
          </StatusPill>
        }
        description={t("description")}
        action={
          (canUpdate || canDelete) && (
            <div className="flex flex-wrap items-center gap-2">
              {canUpdate && (
                <RowActionButton icon="pencil" onClick={() => setEditOpen(true)}>
                  {t("edit")}
                </RowActionButton>
              )}
              {canDelete && (
                <RowActionButton icon="trash-2" tone="danger" onClick={handleDeleteVehicle} disabled={isPending}>
                  {t("delete")}
                </RowActionButton>
              )}
            </div>
          )
        }
      />

      <div className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="dash-card rounded-[22px] p-5">
          <div className="flex items-center gap-3">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-brand-50 text-brand-700">
              <Icon name="user" size={20} strokeWidth={1.75} />
            </span>
            <p className="text-sm font-medium text-text-secondary">{t("detail.responsibleLabel")}</p>
          </div>
          {responsiblePersonName ? (
            <div className="mt-4 flex items-center gap-3">
              <Avatar name={responsiblePersonName} size={44} />
              <div className="min-w-0">
                <p className="truncate text-base font-semibold text-brand-900">{responsiblePersonName}</p>
                {responsiblePersonContact && (
                  <p className="mt-0.5 truncate text-sm font-normal text-text-secondary">{responsiblePersonContact}</p>
                )}
              </div>
            </div>
          ) : (
            <p className="mt-4 text-base font-semibold text-brand-900">—</p>
          )}
        </div>

        <div className="dash-card rounded-[22px] p-5">
          <div className="flex items-center gap-3">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-brand-50 text-brand-700">
              <Icon name="square-parking" size={20} strokeWidth={1.75} />
            </span>
            <p className="text-sm font-medium text-text-secondary">{t("detail.parkingSpotLabel")}</p>
          </div>
          <p className="mt-4 font-heading text-2xl font-bold text-brand-900">{parkingSpotNumber ?? t("noParkingSpot")}</p>
        </div>

        <div className="dash-card rounded-[22px] p-5">
          <div className="flex items-center gap-3">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-brand-50 text-brand-700">
              <Icon name="building-2" size={20} strokeWidth={1.75} />
            </span>
            <p className="text-sm font-medium text-text-secondary">{t("detail.unitLabel")}</p>
          </div>
          <p className="mt-4 font-heading text-2xl font-bold text-brand-900">{unitLabel ?? "—"}</p>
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
