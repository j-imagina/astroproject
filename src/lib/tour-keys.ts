/**
 * Guided tour keys, shared between server components (which check
 * completion via getTourCompleted) and the client tour components
 * (which drive/persist it via useModuleTour). Kept in a plain module —
 * no "use client" — because exports from a client module become opaque
 * client-reference stubs when imported server-side, which broke the
 * server-side tourKey lookups (see person-tour-progress GET filtering
 * on a serialized stub instead of the real key).
 */
export const WELCOME_TOUR_KEY = "welcome";
export const DASHBOARD_TOUR_KEY = "dashboard";
export const STRUCTURE_TOUR_KEY = "structure";
export const UNITS_TOUR_KEY = "units";
export const PERSONS_TOUR_KEY = "persons";
