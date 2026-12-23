import { useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { type GoalsResponse, goalsResponseSchema } from "@plate/shared";
import { useSession } from "./session";

// The effective daily goals, read again each time the screen comes back into view, so a change
// made in Profile or Daily goals shows at once; `null` until they are read.
export function useGoals(): GoalsResponse | null {
  const { requestWithSession } = useSession();
  const [goals, setGoals] = useState<GoalsResponse | null>(null);

  useFocusEffect(
    useCallback(() => {
      let isCurrent = true;
      requestWithSession("/goals").then(
        (body) => {
          const parsed = goalsResponseSchema.safeParse(body);
          if (isCurrent && parsed.success) setGoals(parsed.data);
        },
        () => undefined,
      );
      return () => {
        isCurrent = false;
      };
    }, [requestWithSession]),
  );

  return goals;
}
