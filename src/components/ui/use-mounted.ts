"use client";

import { useSyncExternalStore } from "react";

const noopSubscribe = () => () => {};

/**
 * True only once hydration has finished. Use to gate content (e.g. a
 * `createPortal` tree) that must render identically to the server on the
 * first client pass — rendering it immediately based on `typeof document`
 * causes a hydration mismatch, since the server always sees `undefined`.
 * Implemented via useSyncExternalStore (server/client snapshots differ)
 * rather than an effect + setState, which react-hooks/set-state-in-effect
 * flags.
 */
export function useMounted(): boolean {
  return useSyncExternalStore(
    noopSubscribe,
    () => true,
    () => false
  );
}
