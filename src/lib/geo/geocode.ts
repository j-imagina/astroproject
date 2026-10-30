import "server-only";
import type { Coordinates } from "./types";

export type GeocodeResult = Coordinates & { displayName: string };

/**
 * Looks up an address with OpenStreetMap's Nominatim. Runs on the server only:
 * Nominatim requires an identifying User-Agent and asks for a limited request rate.
 * Returns null when nothing matches.
 */
export async function geocodeAddress(
  query: string,
  options: { countryCode?: string; locale?: string } = {}
): Promise<GeocodeResult | null> {
  const params = new URLSearchParams({ q: query, format: "json", limit: "1" });
  if (options.countryCode) params.set("countrycodes", options.countryCode.toLowerCase());

  const response = await fetch(`https://nominatim.openstreetmap.org/search?${params}`, {
    headers: {
      "User-Agent": "HabitappWeb/1.0 (admin condominium location)",
      "Accept-Language": options.locale ?? "es",
    },
    cache: "no-store",
  });

  if (!response.ok) {
    throw new Error(`Geocoding failed with status ${response.status}`);
  }

  const results = (await response.json()) as Array<{ lat: string; lon: string; display_name: string }>;
  const first = results[ 0 ];
  if (!first) return null;

  return {
    latitude: Number(first.lat),
    longitude: Number(first.lon),
    displayName: first.display_name,
  };
}
