// Pole ukazuje platnou hodnotu (Zpět, jiný vybraný prvek). Nepíše-li v něm uživatel, vrátí se hned s vykreslením –
// pozdější efekt by smazal číslo napsané těsně po otevření pole. Rozepsané číslo se nechá až po vykreslení, aby ho
// odchod z pole stihl zapsat (klik v kresbě vybere jiný prvek dřív, než pole dostane blur).
import { useEffect, useLayoutEffect, useRef } from 'preact/hooks';

export function useValueReset(value: unknown, typing: () => boolean, reset: () => void) {
  const late = useRef(false);
  useLayoutEffect(() => {
    late.current = typing();
    if (!late.current) reset();
  }, [value]);
  useEffect(() => {
    if (late.current) reset();
    late.current = false;
  }, [value]);
}
