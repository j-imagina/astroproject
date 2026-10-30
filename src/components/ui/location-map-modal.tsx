"use client";

import { useState } from "react";
import dynamic from "next/dynamic";
import { Button } from "./button";
import { Icon } from "./icon";
import { Modal } from "./modal";
import type { Coordinates } from "@/lib/geo/types";

// Leaflet touches `window`, so the map is only ever rendered in the browser.
const LocationMapCanvas = dynamic(() => import("./location-map-canvas"), {
  ssr: false,
  loading: () => <div className="h-full w-full bg-surface-1" aria-hidden />,
});

export type LocationMapLabels = {
  title: string;
  description: string;
  hint: string;
  notFound: string;
  confirm: string;
  cancel: string;
};

export function LocationMapModal({
  open,
  onClose,
  initialPoint,
  focus,
  notFound,
  labels,
  onConfirm,
}: {
  open: boolean;
  onClose: () => void;
  /** Where the pin starts: the saved location, or the result of the last lookup. */
  initialPoint: Coordinates | null;
  /** A new object each time an address is looked up; moves the map to it. */
  focus: Coordinates | null;
  notFound: boolean;
  labels: LocationMapLabels;
  onConfirm: (point: Coordinates) => void;
}) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={labels.title}
      description={labels.description}
      icon={<Icon name="map-pin" size={20} strokeWidth={1.75} />}
    >
      {/* Mounted only while open, so every opening starts from its own point. */}
      {open && (
        <LocationMapContent
          initialPoint={initialPoint}
          focus={focus}
          notFound={notFound}
          labels={labels}
          onConfirm={onConfirm}
          onCancel={onClose}
        />
      )}
    </Modal>
  );
}

function LocationMapContent({
  initialPoint,
  focus,
  notFound,
  labels,
  onConfirm,
  onCancel,
}: {
  initialPoint: Coordinates | null;
  focus: Coordinates | null;
  notFound: boolean;
  labels: LocationMapLabels;
  onConfirm: (point: Coordinates) => void;
  onCancel: () => void;
}) {
  const [ point, setPoint ] = useState<Coordinates | null>(initialPoint);

  return (
    <div className="flex flex-col gap-4">
      {notFound && <p className="text-sm font-medium text-text-danger">{labels.notFound}</p>}
      <p className="text-sm text-text-secondary">{labels.hint}</p>

      <div className="h-72 overflow-hidden rounded-element border border-border">
        <LocationMapCanvas point={point} focus={focus} onChange={setPoint} />
      </div>

      <div className="flex justify-end gap-3">
        <Button type="button" intent="outline" onClick={onCancel}>
          {labels.cancel}
        </Button>
        <Button type="button" intent="primary" disabled={!point} onClick={() => point && onConfirm(point)}>
          {labels.confirm}
        </Button>
      </div>
    </div>
  );
}
