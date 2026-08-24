"use client";

import { useTranslations } from "next-intl";
import { TourOverlay, ReplayTourButton, type TourStep } from "@/components/ui/tour";
import { useModuleTour } from "@/components/ui/use-module-tour";
import { PERSONS_TOUR_KEY } from "@/lib/tour-keys";

export function PersonsTour({ initiallyCompleted }: { initiallyCompleted: boolean }) {
  const t = useTranslations("PersonsPage.tour");
  const tCommon = useTranslations("Tour");
  const { open, finish, replay } = useModuleTour(PERSONS_TOUR_KEY, initiallyCompleted);

  const steps: TourStep[] = [
    { target: "[data-tour='persons-stats']", title: t("steps.stats.title"), description: t("steps.stats.description") },
    { target: "[data-tour='persons-roles']", title: t("steps.roles.title"), description: t("steps.roles.description") },
    { target: "[data-tour='persons-add']", title: t("steps.add.title"), description: t("steps.add.description") },
    { target: "[data-tour='persons-table']", title: t("steps.table.title"), description: t("steps.table.description") },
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
