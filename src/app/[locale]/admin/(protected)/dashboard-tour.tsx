"use client";

import { useTranslations } from "next-intl";
import { TourOverlay, ReplayTourButton, type TourStep } from "@/components/ui/tour";
import { useModuleTour } from "@/components/ui/use-module-tour";
import { DASHBOARD_TOUR_KEY } from "@/lib/tour-keys";

export function DashboardTour({ initiallyCompleted }: { initiallyCompleted: boolean }) {
  const t = useTranslations("AdminPage.tour");
  const tCommon = useTranslations("Tour");
  const { open, finish, replay } = useModuleTour(DASHBOARD_TOUR_KEY, initiallyCompleted);

  const steps: TourStep[] = [
    { target: "[data-tour='dashboard-indicators']", title: t("steps.indicators.title"), description: t("steps.indicators.description") },
    { target: "[data-tour='dashboard-activity']", title: t("steps.activity.title"), description: t("steps.activity.description") },
    { target: "[data-tour='dashboard-tasks']", title: t("steps.tasks.title"), description: t("steps.tasks.description") },
    { target: "[data-tour='dashboard-quick-actions']", title: t("steps.quickActions.title"), description: t("steps.quickActions.description") },
  ];

  return (
    <>
      <div className="flex justify-end px-6 lg:px-10">
        <ReplayTourButton label={tCommon("replay")} onReplay={replay} />
      </div>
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
