import { invoke } from "@tauri-apps/api/core";
import { check } from "@tauri-apps/plugin-updater";
import { useEffect, useRef } from "react";

const DAILY_UPDATE_REMINDER_DATE_KEY = "twicepal:daily-update-reminder-date";
const STARTUP_CHECK_DELAY_MS = 2_500;
const CHECK_TIMEOUT_MS = 15_000;

function getLocalDateKey(now = new Date()): string {
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function isTauriRuntime(): boolean {
  return (
    typeof window !== "undefined" &&
    ("__TAURI_INTERNALS__" in window || "__TAURI__" in window)
  );
}

/**
 * Checks for app updates once per calendar day on the user's first launch.
 * If an update is available, opens the member-themed update reminder window.
 */
export function useDailyUpdateReminder(enabled: boolean): void {
  const ranRef = useRef(false);

  useEffect(() => {
    if (!enabled || ranRef.current || !isTauriRuntime()) {
      return;
    }
    ranRef.current = true;

    const today = getLocalDateKey();
    try {
      const lastCheckedDate = window.localStorage.getItem(
        DAILY_UPDATE_REMINDER_DATE_KEY,
      );
      if (lastCheckedDate === today) {
        return;
      }
    } catch {
      // Ignore storage access errors in restricted environments.
    }

    let cancelled = false;
    const timer = window.setTimeout(() => {
      void (async () => {
        let timeoutId: number | null = null;
        try {
          const timeoutPromise = new Promise<never>((_, reject) => {
            timeoutId = window.setTimeout(() => {
              reject(new Error("Daily update check timed out"));
            }, CHECK_TIMEOUT_MS);
          });
          const update = await Promise.race([check(), timeoutPromise]);
          if (timeoutId !== null) window.clearTimeout(timeoutId);
          if (cancelled) return;

          // Mark today as checked only when the check succeeds, so an offline
          // morning launch can still check later the same day.
          try {
            window.localStorage.setItem(DAILY_UPDATE_REMINDER_DATE_KEY, today);
          } catch {
            // Ignore storage write errors.
          }

          if (update) {
            await invoke("open_update_prompt_window", {
              version: update.version,
              body: (update.body ?? "").trim(),
            });
          }
        } catch {
          if (timeoutId !== null) window.clearTimeout(timeoutId);
          // Silent failure on background daily check to avoid nagging when offline.
        }
      })();
    }, STARTUP_CHECK_DELAY_MS);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [enabled]);
}
