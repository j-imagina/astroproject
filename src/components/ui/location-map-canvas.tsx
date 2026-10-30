"use client";

import "leaflet/dist/leaflet.css";
import { useEffect } from "react";
import L from "leaflet";
import { MapContainer, Marker, TileLayer, useMap, useMapEvents } from "react-leaflet";
import type { Coordinates } from "@/lib/geo/types";

/** Used when there is no point yet: a whole-world view, so the user can pick any country. */
const WORLD_CENTER: [ number, number ] = [ 15, 0 ];

// Drawn in SVG so it doesn't depend on Leaflet's default marker images, which bundlers break.
const pinIcon = L.divIcon({
  className: "",
  iconSize: [ 32, 40 ],
  iconAnchor: [ 16, 40 ],
  html: `<svg width="32" height="40" viewBox="0 0 32 40"><path d="M16 0C7.2 0 0 7.2 0 16c0 11.5 16 24 16 24s16-12.5 16-24C32 7.2 24.8 0 16 0z" fill="#0f766e"/><circle cx="16" cy="16" r="6" fill="#ffffff"/></svg>`,
});

function ClickToPlace({ onChange }: { onChange: (point: Coordinates) => void }) {
  useMapEvents({
    click(event) {
      onChange({ latitude: event.latlng.lat, longitude: event.latlng.lng });
    },
  });
  return null;
}

/**
 * Moves the view when a new `focus` object arrives (a fresh address lookup), not on every pin drag.
 * The map sits inside a modal that animates in, so its size is only final after a short delay;
 * centering before that leaves the pin offset from where it really is.
 */
function FocusOnResult({ focus }: { focus: Coordinates | null }) {
  const map = useMap();
  useEffect(() => {
    const timer = window.setTimeout(() => {
      map.invalidateSize();
      if (focus) map.setView([ focus.latitude, focus.longitude ], 16);
    }, 250);
    return () => window.clearTimeout(timer);
  }, [ focus, map ]);
  return null;
}

export default function LocationMapCanvas({
  point,
  focus,
  onChange,
}: {
  point: Coordinates | null;
  focus: Coordinates | null;
  onChange: (point: Coordinates) => void;
}) {
  return (
    <MapContainer
      center={point ? [ point.latitude, point.longitude ] : WORLD_CENTER}
      zoom={point ? 16 : 2}
      scrollWheelZoom
      className="h-full w-full"
    >
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
      />
      <ClickToPlace onChange={onChange} />
      <FocusOnResult focus={focus} />
      {point && (
        <Marker
          position={[ point.latitude, point.longitude ]}
          icon={pinIcon}
          draggable
          eventHandlers={{
            dragend(event) {
              const latlng = event.target.getLatLng();
              onChange({ latitude: latlng.lat, longitude: latlng.lng });
            },
          }}
        />
      )}
    </MapContainer>
  );
}
