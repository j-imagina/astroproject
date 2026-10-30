"use server";

import { getSessionCookie } from "@/lib/auth/session";
import { geocodeAddress, type GeocodeResult } from "./geocode";

export type GeocodeLocationResult = {
  point?: GeocodeResult;
  /** The address was searched but nothing matched. The user can still place the pin by hand. */
  notFound?: true;
  error?: "UNAUTHORIZED" | "INTERNAL_ERROR";
};

/** Looks up a typed condominium address inside its country. Only signed-in users can call it. */
export async function geocodeLocationAction(
  query: string,
  countryCode?: string,
  locale?: string
): Promise<GeocodeLocationResult> {
  const trimmed = query.trim();
  if (!trimmed) return { notFound: true };

  const session = await getSessionCookie();
  if (!session) return { error: "UNAUTHORIZED" };

  try {
    const point = await geocodeAddress(trimmed, { countryCode, locale });
    return point ? { point } : { notFound: true };
  } catch {
    return { error: "INTERNAL_ERROR" };
  }
}
