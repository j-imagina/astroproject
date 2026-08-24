"use client";

import { useTranslations } from "next-intl";
import { TourOverlay, ReplayTourButton, type TourStep } from "@/components/ui/tour";
import { useModuleTour } from "@/components/ui/use-module-tour";
import { UNITS_TOUR_KEY } from "@/lib/tour-keys";

export function UnitsTour({ initiallyCompleted }: { initiallyCompleted: boolean }) {
  const t = useTranslations("StructurePage.unitsTour");
  const tCommon = useTranslations("Tour");
  const { open, finish, replay } = useModuleTour(UNITS_TOUR_KEY, initiallyCompleted);

  const steps: TourStep[] = [
    { target: "[data-tour='units-search']", title: t("steps.search.title"), description: t("steps.search.description") },
    { target: "[data-tour='units-add']", title: t("steps.add.title"), description: t("steps.add.description") },
    { target: "[data-tour='units-grid']", title: t("steps.grid.title"), description: t("steps.grid.description") },
  ];

  return (
    <>
      <ReplayTourButton label={tCommon("replay")} onReplay={replay} />
      {open && (
        <TourOverlay
          steps={steps}
          onComplete={finish}
          onDismiss={finish}
          labels={{
            next: tCommon("next"),
            back: tCommon("back"),
            done: tCommon("done"),
            skip: tCommon("skip"),
            stepOf: (current, total) => tCommon("stepOf", { current, total }),
          }}
        />
      )}
    </>
  );
}
