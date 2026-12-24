// Rozepsané pole patří prvku, u kterého se psalo: klik v kresbě vybere jiný prvek a překreslí panel dřív, než
// pole dostane blur – zápis proto jde přes obsluhu z chvíle psaní, ne přes tu nově vykreslenou.
import { useRef } from 'preact/hooks';

export function usePending<T extends object>(now: T) {
  const mine = useRef<T | null>(null);
  return {
    /** Uživatel píše (onInput): zapamatuje si, komu hodnota patří. */
    typed: () => void (mine.current ??= now),
    /** Komu rozepsaná hodnota patří; bez psaní aktuální prvek. */
    owner: () => mine.current ?? now,
    /** Je v poli něco rozepsaného? */
    typing: () => mine.current !== null,
    done: () => void (mine.current = null),
  };
}
