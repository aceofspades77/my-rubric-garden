import { useCallback, useEffect, useRef, useState } from "react";

/**
 * Text the person is typing. It shows at once and is saved shortly after they stop,
 * when they leave the box, and when the box goes away.
 */
export function useDraft(value: string, onSave: (next: string) => void, delay = 700) {
  const [draft, setDraft] = useState(value);
  const saved = useRef(value);
  const latest = useRef(value);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const onSaveRef = useRef(onSave);
  onSaveRef.current = onSave;

  useEffect(() => {
    // While the person has typing that is not saved yet, their words win.
    if (latest.current !== saved.current) return;
    if (value !== saved.current) {
      // Changed from somewhere else (a file was loaded, the starting rules were put back).
      saved.current = value;
      latest.current = value;
      setDraft(value);
    }
  }, [value]);

  const flush = useCallback(() => {
    if (timer.current) {
      clearTimeout(timer.current);
      timer.current = null;
    }
    if (latest.current !== saved.current) {
      saved.current = latest.current;
      onSaveRef.current(latest.current);
    }
  }, []);

  const change = useCallback(
    (next: string) => {
      latest.current = next;
      setDraft(next);
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(flush, delay);
    },
    [flush, delay],
  );

  useEffect(() => flush, [flush]);

  return { draft, change, flush };
}
