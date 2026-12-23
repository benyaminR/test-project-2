import { type ReactNode, createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { type Profile, profileSchema } from "@plate/shared";
import { ApiError } from "./api";
import { useSession } from "./session";

// Where the logged-in user's profile stands: still being read, missing (the user must set it up),
// read, or unreadable because the backend could not be reached.
export type ProfileState =
  | { status: "loading" }
  | { status: "missing" }
  | { status: "ready"; profile: Profile }
  | { status: "unavailable" };

interface ProfileContextValue {
  profileState: ProfileState;
  // Saves the profile on the backend, then keeps it here.
  saveProfile: (profile: Profile) => Promise<void>;
  // Reads the profile again, after it could not be read.
  reloadProfile: () => void;
}

const ProfileContext = createContext<ProfileContextValue | null>(null);

// Reads the profile of whoever is logged in, so the app knows whether to show Set up your profile.
export function ProfileProvider({ children }: { children: ReactNode }) {
  const { session, requestWithSession } = useSession();
  // What was read, with the session it was read for, so another user's profile is never shown.
  const [read, setRead] = useState<{ token: string; state: ProfileState } | null>(null);
  const token = session?.token ?? null;
  // Counts the reloads, so each one reads the profile again.
  const [reloadCount, setReloadCount] = useState(0);

  useEffect(() => {
    if (token === null) return;
    let isCurrent = true;
    requestWithSession("/profile").then(
      (body) => {
        if (!isCurrent) return;
        const parsed = profileSchema.safeParse(body);
        setRead({ token, state: parsed.success ? { status: "ready", profile: parsed.data } : { status: "unavailable" } });
      },
      (error: unknown) => {
        if (!isCurrent) return;
        const isMissing = error instanceof ApiError && error.status === 404;
        setRead({ token, state: { status: isMissing ? "missing" : "unavailable" } });
      },
    );
    return () => {
      isCurrent = false;
    };
  }, [token, requestWithSession, reloadCount]);

  const reloadProfile = useCallback(() => {
    setRead(null);
    setReloadCount((count) => count + 1);
  }, []);

  const saveProfile = useCallback(
    async (profile: Profile) => {
      const saved = profileSchema.parse(await requestWithSession("/profile", { method: "PUT", body: profile }));
      if (token !== null) setRead({ token, state: { status: "ready", profile: saved } });
    },
    [token, requestWithSession],
  );

  const value = useMemo(() => {
    const profileState: ProfileState = read !== null && read.token === token ? read.state : { status: "loading" };
    return { profileState, saveProfile, reloadProfile };
  }, [read, token, saveProfile, reloadProfile]);

  return <ProfileContext.Provider value={value}>{children}</ProfileContext.Provider>;
}

export function useProfile(): ProfileContextValue {
  const value = useContext(ProfileContext);
  if (value === null) throw new Error("useProfile is used outside a ProfileProvider");
  return value;
}
