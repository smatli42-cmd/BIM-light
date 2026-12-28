// Překreslení při změně knihovny Moje atypy (načtení, uložení, správa) – knihovna je mimo sezení.
import { useEffect, useState } from 'preact/hooks';
import {
  atypLibraryOf,
  ensureAtypLibrary,
  onAtypLibrary,
  type AtypLibraryView,
} from '../../session/atyp-library.ts';
import type { Session } from '../../session/session.ts';

export function useAtypLibrary(s: Session): AtypLibraryView {
  const [, setV] = useState(0);
  useEffect(() => {
    const off = onAtypLibrary(() => setV((v) => v + 1));
    void ensureAtypLibrary();
    return off;
  }, []);
  return atypLibraryOf(s);
}
