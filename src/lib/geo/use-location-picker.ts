"use client";

import { useState } from "react";
import { geocodeLocationAction } from "./actions";
import type { Coordinates } from "./types";

/**
 * Keeps a condominium's map point for a form. `point` is the confirmed location
 * that gets submitted. `candidate` is the pin shown in the map while it is open,
 * so the user can adjust it before confirming.
 */
export function useLocationPicker(initialPoint: Coordinates | null, locale: string) {
  const [ point, setPoint ] = useState<Coordinates | null>(initialPoint);
  const [ candidate, setCandidate ] = useState<Coordinates | null>(initialPoint);
  const [ focus, setFocus ] = useState<Coordinates | null>(null);
  const [ notFound, setNotFound ] = useState(false);
  const [ mapOpen, setMapOpen ] = useState(false);
  const [ locating, setLocating ] = useState(false);

  /** Looks up the typed address and opens the map on the result. */
  const locate = async (query: string, countryCode?: string) => {
    setLocating(true);
    const result = await geocodeLocationAction(query, countryCode, locale);
    setLocating(false);

    const found = result.point ? { latitude: result.point.latitude, longitude: result.point.longitude } : null;
    setNotFound(!found);
    setFocus(found);
    setCandidate(found ?? point);
    setMapOpen(true);
  };

  const confirm = (next: Coordinates) => {
    setPoint(next);
    setCandidate(next);
    setMapOpen(false);
  };

  const close = () => setMapOpen(false);

  return { point, candidate, focus, notFound, mapOpen, locating, locate, confirm, close };
}
