import type { LocationMapLabels } from "@/components/ui/location-map-modal";

/** Builds the map modal's labels from `AdminPage.onboarding.form.locationMap`. */
export function locationMapLabels(translate: (key: string) => string): LocationMapLabels {
  return {
    title: translate("form.locationMap.title"),
    description: translate("form.locationMap.description"),
    hint: translate("form.locationMap.hint"),
    notFound: translate("form.locationMap.notFound"),
    confirm: translate("form.locationMap.confirm"),
    cancel: translate("form.locationMap.cancel"),
  };
}
