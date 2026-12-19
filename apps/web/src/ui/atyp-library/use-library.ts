// Překreslení při změně knihovny Moje atypy (načtení, uložení, správa) – knihovna je mimo sezení.
import { useEffect, useState } from 'preact/hooks';
import {
  atypLibraryState,
  ensureAtypLibrary,
  onAtypLibrary,
  type AtypLibraryState,
} from '../../session/atyp-library.ts';

export function useAtypLibrary(): AtypLibraryState {
  const [, setV] = useState(0);
  useEffect(() => {
    const off = onAtypLibrary(() => setV((v) => v + 1));
    void ensureAtypLibrary();
    return off;
  }, []);
  return atypLibraryState();
}
