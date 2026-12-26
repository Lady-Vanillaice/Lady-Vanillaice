import * as LocalAuthentication from "expo-local-authentication";
import { useCallback, useEffect, useRef, useState } from "react";
import { AppState } from "react-native";

/**
 * Sperrt die App beim Start und nach einer Pause im Hintergrund.
 * `hidden` ist wahr, solange die App nicht vorne ist, damit in der
 * App-Übersicht des iPhones keine Kundendaten zu sehen sind.
 */
export function useAppLock(enabled: boolean, lockAfterMs: number) {
  const [locked, setLocked] = useState(enabled);
  const [hidden, setHidden] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const lockedRef = useRef(enabled);
  const asking = useRef(false);
  const leftAt = useRef<number | null>(null);

  const setLock = useCallback((value: boolean) => {
    lockedRef.current = value;
    setLocked(value);
  }, []);

  const unlock = useCallback(async () => {
    if (asking.current) return;
    asking.current = true;
    setProblem(null);
    try {
      const level = await LocalAuthentication.getEnrolledLevelAsync();
      if (level === LocalAuthentication.SecurityLevel.NONE) {
        setProblem("Richte zuerst in den iPhone-Einstellungen einen Code oder Face ID ein.");
        return;
      }
      const result = await LocalAuthentication.authenticateAsync({
        promptMessage: "Admin entsperren",
        cancelLabel: "Abbrechen",
      });
      if (result.success) setLock(false);
    } catch {
      setProblem("Das Entsperren hat nicht geklappt. Bitte versuch es noch einmal.");
    } finally {
      asking.current = false;
    }
  }, [setLock]);

  useEffect(() => {
    if (!enabled) return;
    void unlock();
    const subscription = AppState.addEventListener("change", (state) => {
      setHidden(state !== "active");
      if (state === "background") {
        leftAt.current ??= Date.now();
      } else if (state === "active" && leftAt.current !== null) {
        const away = Date.now() - leftAt.current;
        leftAt.current = null;
        if (away >= lockAfterMs) setLock(true);
        if (lockedRef.current) void unlock();
      }
    });
    return () => subscription.remove();
  }, [enabled, lockAfterMs, setLock, unlock]);

  return { locked, hidden, problem, unlock };
}
