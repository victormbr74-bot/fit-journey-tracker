import { useFocusEffect } from "expo-router";
import { useCallback, useRef, useState } from "react";

import { ApiError } from "@/lib/api.gen";
import { BackendUnavailableError } from "@/lib/lovable-api";

export type LoadState<T> =
  | { status: "loading" }
  | { status: "ready"; data: T }
  | { status: "error"; code?: number }
  | { status: "unavailable" };

/** Loads once and again each time the screen gains focus; a failed refresh keeps what is already shown. */
export function useLoad<T>(load: () => Promise<T>) {
  const [state, setState] = useState<LoadState<T>>({ status: "loading" });
  const loadRef = useRef(load);
  loadRef.current = load;

  const reload = useCallback(async () => {
    try {
      const data = await loadRef.current();
      setState({ status: "ready", data });
    } catch (error) {
      setState((prev) => {
        if (prev.status === "ready" && !(error instanceof ApiError && error.status === 409)) return prev;
        if (error instanceof BackendUnavailableError) return { status: "unavailable" };
        return { status: "error", code: error instanceof ApiError ? error.status : undefined };
      });
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void reload();
    }, [reload]),
  );

  const retry = useCallback(() => {
    setState({ status: "loading" });
    void reload();
  }, [reload]);

  const setData = useCallback((update: (data: T) => T) => {
    setState((prev) => (prev.status === "ready" ? { status: "ready", data: update(prev.data) } : prev));
  }, []);

  return { state, reload, retry, setData };
}
