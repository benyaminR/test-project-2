import { useCallback } from "react";
import type { DayLog, LogDate } from "@plate/shared";
import { type Load, useLoad } from "./load";
import { useBackend } from "./session";

// The log of `date`, read again each time the screen comes back into view, so an entry added,
// changed or deleted on another screen shows at once.
export function useDayLog(date: LogDate): { load: Load<DayLog>; reload: () => void } {
  const backend = useBackend();
  return useLoad(useCallback(() => backend.getDayLog(date), [backend, date]));
}
