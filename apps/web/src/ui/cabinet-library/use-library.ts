// Překreslení při změně vlastní knihovny skříní (načtení, uložení, správa) – knihovna je mimo sezení.
import { useEffect, useState } from 'preact/hooks';
import {
  cabinetLibraryState,
  ensureCabinetLibrary,
  onCabinetLibrary,
  type CabinetLibraryState,
} from '../../session/cabinet-library.ts';

export function useCabinetLibrary(): CabinetLibraryState {
  const [, setV] = useState(0);
  useEffect(() => {
    const off = onCabinetLibrary(() => setV((v) => v + 1));
    void ensureCabinetLibrary();
    return off;
  }, []);
  return cabinetLibraryState();
}
