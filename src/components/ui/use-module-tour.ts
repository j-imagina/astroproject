"use client";

import { useState } from "react";
import { completeTourAction, replayTourAction } from "@/lib/auth/actions";

/**
 * Drives a single module's guided tour: starts open only if the server told
 * us (via `initiallyCompleted`, from getTourCompleted) that it hasn't been
 * seen yet, persists completion/dismissal, and exposes `replay()` for a
 * "Replay tour" button. One instance per tourKey per page.
 */
export function useModuleTour(tourKey: string, initiallyCompleted: boolean) {
  const [ open, setOpen ] = useState(!initiallyCompleted);

  const finish = async () => {
    setOpen(false);
    await completeTourAction(tourKey);
  };

  const replay = async () => {
    await replayTourAction(tourKey);
    setOpen(true);
  };

  return { open, finish, replay };
}
