// Ctrl+Z / Ctrl+Y v okně bez výkresu (výkaz): Zpět a Znovu modelu jako v ostatních oknech, mimo psaní do pole.
import { useEffect } from 'preact/hooks';
import { fieldKeepsKey } from '../../keys/field.ts';
import type { Session } from '../../session/session.ts';

export function useHistoryKeys(s: Session, active: boolean) {
  useEffect(() => {
    if (!active) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.defaultPrevented || fieldKeepsKey(e) || !(e.ctrlKey || e.metaKey) || !/^[zy]$/i.test(e.key))
        return;
      e.preventDefault();
      if (e.key.toLowerCase() === 'z' && !e.shiftKey) s.undo();
      else s.redo();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [s, active]);
}
