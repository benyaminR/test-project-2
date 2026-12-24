import type { GoalsResponse } from "@plate/shared";
import { type Load, useLoad } from "./load";
import { useBackend } from "./session";

// The effective daily goals, read again each time the screen comes back into view, so a change
// made in Profile or Daily goals shows at once.
export function useGoals(): { load: Load<GoalsResponse>; reload: () => void } {
  return useLoad(useBackend().getGoals);
}
