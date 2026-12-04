// Zkušební pád části rozhraní pro prohlížečové testy hranice chyb (window.__bim.crashPart).
// Žádost platí na jedno vykreslení; „Zkusit znovu“ pak část vykreslí normálně.
import { useEffect, useState } from 'preact/hooks';

const pending = new Set<string>();
const listeners = new Set<() => void>();

/** Příští vykreslení části `name` vyhodí chybu. */
export function requestCrash(name: string) {
  pending.add(name);
  for (const f of listeners) f();
}

export function CrashProbe({ name }: { name: string }) {
  const [, tick] = useState(0);
  useEffect(() => {
    const f = () => tick((n) => n + 1);
    listeners.add(f);
    return () => void listeners.delete(f);
  }, []);
  if (pending.delete(name)) throw new Error(`Zkušební chyba v části „${name}“`);
  return null;
}
