import * as SecureStore from "expo-secure-store";
import { type ReactNode, createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { type SessionResponse, sessionResponseSchema } from "@plate/shared";
import { ApiError, type ApiRequestOptions, requestApi } from "./api";
import { type Backend, createBackend } from "./backend";

const sessionKey = "session";

interface SessionContextValue {
  // The logged-in user's session, or null when nobody is logged in.
  session: SessionResponse | null;
  // True until the session kept in the keychain has been read.
  isLoading: boolean;
  startSession: (session: SessionResponse) => Promise<void>;
  endSession: () => Promise<void>;
  // The backend's routes, called with the session token; a 401 ends the session, which shows Log in.
  backend: Backend;
}

const SessionContext = createContext<SessionContextValue | null>(null);

async function readStoredSession(): Promise<SessionResponse | null> {
  const stored = await SecureStore.getItemAsync(sessionKey);
  if (stored === null) return null;
  try {
    const parsed = sessionResponseSchema.safeParse(JSON.parse(stored));
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

// Keeps the session in the keychain through `expo-secure-store`, so the user stays logged in
// after closing the app.
export function SessionProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<SessionResponse | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let isMounted = true;
    readStoredSession().then((stored) => {
      if (!isMounted) return;
      setSession(stored);
      setIsLoading(false);
    });
    return () => {
      isMounted = false;
    };
  }, []);

  const startSession = useCallback(async (started: SessionResponse) => {
    await SecureStore.setItemAsync(sessionKey, JSON.stringify(started));
    setSession(started);
  }, []);

  const endSession = useCallback(async () => {
    await SecureStore.deleteItemAsync(sessionKey);
    setSession(null);
  }, []);

  const requestWithSession = useCallback(
    async (path: string, options: Omit<ApiRequestOptions, "token"> = {}) => {
      try {
        return await requestApi(path, { ...options, token: session?.token });
      } catch (error) {
        if (error instanceof ApiError && error.status === 401) await endSession();
        throw error;
      }
    },
    [session, endSession],
  );

  const backend = useMemo(() => createBackend(requestWithSession), [requestWithSession]);

  const value = useMemo(
    () => ({ session, isLoading, startSession, endSession, backend }),
    [session, isLoading, startSession, endSession, backend],
  );

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function useSession(): SessionContextValue {
  const value = useContext(SessionContext);
  if (value === null) throw new Error("useSession is used outside a SessionProvider");
  return value;
}

export function useBackend(): Backend {
  return useSession().backend;
}
