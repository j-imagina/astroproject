import type { Coordinates } from "./types";

/**
 * Reads a latitude/longitude pair from submitted form data. Both or neither must
 * be present, and each must be inside its valid range. Returns undefined when the
 * pair is absent or invalid, so the caller simply omits it.
 */
export function parseCoordinates(formData: FormData): Coordinates | undefined {
  const rawLatitude = formData.get("latitude");
  const rawLongitude = formData.get("longitude");
  if (typeof rawLatitude !== "string" || typeof rawLongitude !== "string") return undefined;
  if (rawLatitude === "" || rawLongitude === "") return undefined;

  const latitude = Number(rawLatitude);
  const longitude = Number(rawLongitude);
  if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) return undefined;
  if (latitude < -90 || latitude > 90 || longitude < -180 || longitude > 180) return undefined;

  return { latitude, longitude };
}

/** The saved point of a condominium, or null when it has no location yet. */
export function coordinatesOf(source: { latitude?: number | null; longitude?: number | null }): Coordinates | null {
  if (source.latitude == null || source.longitude == null) return null;
  return { latitude: source.latitude, longitude: source.longitude };
}
