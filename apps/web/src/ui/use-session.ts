import { useEffect, useState } from 'preact/hooks';
import type { Session } from '../session/session.ts';

/**
 * Překreslí komponentu při změně stavu sezení (model, výběr, nástroj, volby). Pohyb kurzoru, posun a zoom
 * výkresu ji nepřekreslí (revize 58-1) – komponenta, která ukazuje něco u kurzoru, použije `useCursor`.
 */
export function useSession(s: Session): number {
  const [version, setVersion] = useState(0);
  useEffect(() => s.subscribe((kind) => kind === 'state' && setVersion((v) => v + 1)), [s]);
  return version;
}

/** Překreslí komponentu při každé změně včetně pohybu kurzoru, posunu a zoomu (tracker, karta, souřadnice). */
export function useCursor(s: Session): number {
  const [version, setVersion] = useState(0);
  useEffect(() => s.subscribe(() => setVersion((v) => v + 1)), [s]);
  return version;
}
