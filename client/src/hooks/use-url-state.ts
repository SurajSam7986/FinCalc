import { useCallback, useEffect, useRef, useState } from "react";

type Primitive = string | number | boolean;

/**
 * Syncs calculator inputs to/from the URL query string so links are shareable.
 * Safely clamps/validates numbers and booleans against defaults.
 */
export function useUrlState<T extends Record<string, Primitive>>(
  defaults: T,
  allowedEnumValues?: Partial<{ [K in keyof T]: readonly string[] }>,
) {
  const [state, setState] = useState<T>(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      const next = { ...defaults };

      (Object.keys(defaults) as Array<keyof T>).forEach((key) => {
        const raw = params.get(String(key));
        if (raw === null) return;
        const def = defaults[key];

        if (typeof def === "number") {
          const parsed = Number(raw);
          if (Number.isFinite(parsed)) {
            next[key] = parsed as T[keyof T];
          }
        } else if (typeof def === "boolean") {
          if (raw === "true" || raw === "1") next[key] = true as T[keyof T];
          if (raw === "false" || raw === "0") next[key] = false as T[keyof T];
        } else {
          const allowed = allowedEnumValues?.[key];
          if (!allowed || allowed.includes(raw)) {
            next[key] = raw as T[keyof T];
          }
        }
      });

      return next;
    } catch {
      return defaults;
    }
  });

  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    if (timerRef.current) window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(() => {
      try {
        const params = new URLSearchParams();
        (Object.keys(defaults) as Array<keyof T>).forEach((key) => {
          if (state[key] !== defaults[key]) {
            params.set(String(key), String(state[key]));
          }
        });
        const qs = params.toString();
        const newUrl = qs ? `${window.location.pathname}?${qs}` : window.location.pathname;
        window.history.replaceState(null, "", newUrl);
      } catch {
        // Ignore history restrictions
      }
    }, 250);

    return () => {
      if (timerRef.current) window.clearTimeout(timerRef.current);
    };
  }, [state, defaults]);

  const updateField = useCallback(<K extends keyof T>(key: K, value: T[K]) => {
    setState((prev) => ({ ...prev, [key]: value }));
  }, []);

  const reset = useCallback(() => {
    setState(defaults);
    try {
      window.history.replaceState(null, "", window.location.pathname);
    } catch {
      // ignore
    }
  }, [defaults]);

  const replaceAll = useCallback((nextValues: Partial<T>) => {
    setState((prev) => ({ ...prev, ...nextValues }));
  }, []);

  return { values: state, updateField, reset, replaceAll };
}
