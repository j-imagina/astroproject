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
export const PETS_TOUR_KEY = "pets";
export const PET_TYPES_TOUR_KEY = "petTypes";
export const VEHICLES_TOUR_KEY = "vehicles";
export const GUARDS_TOUR_KEY = "guards";
export const SCHEDULES_TOUR_KEY = "schedules";
export const PARKING_TOUR_KEY = "parking";
export const COMMON_AREAS_TOUR_KEY = "commonAreas";
export const RESERVATIONS_TOUR_KEY = "reservations";
export const BILLING_TOUR_KEY = "billing";
export const SUPPORT_TICKETS_TOUR_KEY = "supportTickets";
export const SETTINGS_TOUR_KEY = "settings";
export const CONDOMINIUMS_TOUR_KEY = "condominiums";
export const CLIENTS_TOUR_KEY = "clients";
