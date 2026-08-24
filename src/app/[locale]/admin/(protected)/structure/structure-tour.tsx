"use client";

import { useTranslations } from "next-intl";
import { TourOverlay, ReplayTourButton, type TourStep } from "@/components/ui/tour";
import { useModuleTour } from "@/components/ui/use-module-tour";
import { STRUCTURE_TOUR_KEY } from "@/lib/tour-keys";

export function StructureTour({ initiallyCompleted }: { initiallyCompleted: boolean }) {
  const t = useTranslations("StructurePage.tour");
  const tCommon = useTranslations("Tour");
  const { open, finish, replay } = useModuleTour(STRUCTURE_TOUR_KEY, initiallyCompleted);

  const steps: TourStep[] = [
    { target: "[data-tour='structure-stats']", title: t("steps.stats.title"), description: t("steps.stats.description") },
    { target: "[data-tour='structure-search']", title: t("steps.search.title"), description: t("steps.search.description") },
    { target: "[data-tour='structure-add-tower']", title: t("steps.addTower.title"), description: t("steps.addTower.description") },
    { target: "[data-tour='structure-table']", title: t("steps.table.title"), description: t("steps.table.description") },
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
