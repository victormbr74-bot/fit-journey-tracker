import type { Session } from "@supabase/supabase-js";
import { createContext, type ReactNode, useCallback, useContext, useEffect, useMemo, useState } from "react";

import { ApiError, getMe, type GetMeOutput } from "@/lib/api.gen";
import { BackendUnavailableError } from "@/lib/lovable-api";
import { useSession } from "@/lib/supabase-auth";

export type Me = GetMeOutput;
export type ProfileStatus = "loading" | "ready" | "missing" | "error" | "unavailable";

interface AccountValue {
  session: Session | null;
  sessionLoading: boolean;
  me: Me | null;
  status: ProfileStatus;
  reload: () => void;
  setMe: (me: Me) => void;
}

const AccountContext = createContext<AccountValue | null>(null);

export function AccountProvider({ children }: { children: ReactNode }) {
  const { session, loading: sessionLoading } = useSession();
  const userId = session?.user.id ?? null;
  const [me, setMeState] = useState<Me | null>(null);
  const [status, setStatus] = useState<ProfileStatus>("loading");
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    setMeState(null);
    setStatus("loading");
    if (!userId) return;
    getMe()
      .then((profile) => {
        if (!active) return;
        setMeState(profile);
        setStatus("ready");
      })
      .catch((error: unknown) => {
        if (!active) return;
        if (error instanceof ApiError && error.status === 404) setStatus("missing");
        else if (error instanceof BackendUnavailableError) setStatus("unavailable");
        else setStatus("error");
      });
    return () => {
      active = false;
    };
  }, [userId, attempt]);

  const reload = useCallback(() => setAttempt((n) => n + 1), []);
  const setMe = useCallback((next: Me) => {
    setMeState(next);
    setStatus("ready");
  }, []);

  const value = useMemo(
    () => ({ session, sessionLoading, me, status, reload, setMe }),
    [session, sessionLoading, me, status, reload, setMe],
  );
  return <AccountContext.Provider value={value}>{children}</AccountContext.Provider>;
}

export function useAccount(): AccountValue {
  const value = useContext(AccountContext);
  if (!value) throw new Error("useAccount needs AccountProvider");
  return value;
}
