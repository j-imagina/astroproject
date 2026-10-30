import { isPlatformSpace } from "@/lib/auth/access";
import { Forbidden } from "@/components/ui/forbidden";
import { getActiveSpace, getCondominiumSettings } from "@/lib/auth/dal";
import type { CONDOMINIUM_MODULE_KEYS } from "@/lib/auth/types";

export type ModuleSettingKey = (typeof CONDOMINIUM_MODULE_KEYS)[number];

/**
 * Route-level backup for a module the condominium turned off in Settings —
 * the sidebar already hides it, this covers typed/bookmarked URLs. The API
 * enforces the same rule, so this is UX, not the security boundary. A missing
 * settings row means every module is on (backend default).
 */
export async function ModuleGate({ module, children }: { module: ModuleSettingKey; children: React.ReactNode }) {
  const activeSpace = await getActiveSpace();

  if (activeSpace && !isPlatformSpace(activeSpace)) {
    const settings = await getCondominiumSettings(activeSpace.condominiumId);
    if (settings?.[ module ] === false) {
      return <Forbidden variant="module" />;
    }
  }

  return children;
}
