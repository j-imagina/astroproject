"use client";

import { useTranslations } from "next-intl";
import { TourOverlay, ReplayTourButton, type TourStep } from "./tour";
import { useModuleTour } from "./use-module-tour";

/** Where a step points. `header`, `list` and `search` match the `data-tour` anchors on the page. */
export type TourAnchor = "header" | "list" | "search";

/**
 * One step of a module tour. `when` is false for steps the user can't use (for
 * example "add" when they have no create permission), so they're left out.
 */
export type TourStepConfig = {
  /** Text keys under `<namespace>.steps.<key>`. */
  key: string;
  anchor?: TourAnchor;
  when?: boolean;
};

/**
 * A module's guided tour, driven by configuration: the page decides which steps
 * apply to this user from their permissions, and this renders only those.
 */
export function ModuleTour({
  tourKey,
  initiallyCompleted,
  namespace,
  prefix,
  steps: configs,
}: {
  tourKey: string;
  initiallyCompleted: boolean;
  /** Translation namespace holding `steps.<key>.title` and `steps.<key>.description`. */
  namespace: string;
  /** Prefix of the page's `data-tour` anchors, e.g. "pets" for "pets-header". */
  prefix: string;
  steps: TourStepConfig[];
}) {
  const t = useTranslations(namespace);
  const tCommon = useTranslations("Tour");
  const { open, finish, replay } = useModuleTour(tourKey, initiallyCompleted);

  const steps: TourStep[] = configs
    .filter((step) => step.when !== false)
    .map((step) => ({
      target: step.anchor ? `[data-tour='${prefix}-${step.anchor}']` : undefined,
      title: t(`steps.${step.key}.title`),
      description: t(`steps.${step.key}.description`),
    }));

  return (
    <>
      <ReplayTourButton label={tCommon("replay")} onReplay={replay} />
      {open && steps.length > 0 && (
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
