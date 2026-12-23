import { useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { type DayLog, type LogDate, dayLogSchema } from "@plate/shared";
import { useSession } from "./session";

export type DayLogLoad = { status: "loading" } | { status: "loaded"; dayLog: DayLog } | { status: "failed" };

// The log of `date`, read again each time the screen comes back into view, so an entry added,
// changed or deleted on another screen shows at once.
export function useDayLog(date: LogDate): { load: DayLogLoad; reload: () => void } {
  const { requestWithSession } = useSession();
  const [load, setLoad] = useState<DayLogLoad>({ status: "loading" });

  // Reads the log; the returned function drops its answer, for when the screen leaves view first.
  const read = useCallback(() => {
    let isCurrent = true;
    requestWithSession(`/log?date=${date}`)
      .then((answer) => dayLogSchema.parse(answer))
      .then(
        (dayLog) => isCurrent && setLoad({ status: "loaded", dayLog }),
        () => isCurrent && setLoad({ status: "failed" }),
      );
    return () => {
      isCurrent = false;
    };
  }, [date, requestWithSession]);

  useFocusEffect(read);

  const reload = useCallback(() => {
    setLoad({ status: "loading" });
    read();
  }, [read]);

  return { load, reload };
}
