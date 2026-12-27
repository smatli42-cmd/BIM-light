// Otevřený pohled v seznamu (navrh-obsah 2.4): při změně se jeho řádek posune do viditelné části; skupina se kvůli
// němu rozbalí jen u právě založeného pohledu a po kliku na patičku, jinak zůstane sbalená, jak ji uživatel nechal.
import { useEffect, useLayoutEffect, useRef } from 'preact/hooks';

/** Posune seznam na řádek; hlavička skupiny drží nahoře, proto místo nad řádkem. */
function scrollToRow(box: HTMLElement, center: boolean) {
  const row = box.querySelector<HTMLElement>('.cl-row.on');
  if (!row) return;
  const b = box.getBoundingClientRect();
  const r = row.getBoundingClientRect();
  const head = box.querySelector('.cl-head')?.getBoundingClientRect().height ?? 0;
  if (center) box.scrollTop += (r.top + r.bottom - b.top - b.bottom) / 2;
  else if (r.top < b.top + head) box.scrollTop += r.top - b.top - head;
  else if (r.bottom > b.bottom) box.scrollTop += r.bottom - b.bottom;
}

export function useReveal(p: {
  /** Co je otevřené a v jakém seznamu (změna = posunout na řádek). */
  readonly openKey: string;
  readonly list: string;
  /** Klíče všech řádků obou seznamů. */
  readonly keys: ReadonlySet<string>;
  /** Rozbalí skupiny k otevřenému řádku. */
  readonly expand: () => void;
}) {
  const box = useRef<HTMLDivElement>(null);
  const known = useRef<ReadonlySet<string> | null>(null);
  const next = useRef<'center' | 'nearest' | null>(null);
  useEffect(() => {
    const fresh = known.current && !known.current.has(p.openKey) && p.keys.has(p.openKey);
    if (fresh) p.expand();
    next.current = 'nearest';
    if (box.current) scrollToRow(box.current, false);
  }, [p.openKey, p.list]);
  useEffect(() => {
    known.current = p.keys;
  }, [p.keys]);
  // Po rozbalení je řádek v seznamu až při dalším vykreslení.
  useLayoutEffect(() => {
    if (!next.current || !box.current) return;
    scrollToRow(box.current, next.current === 'center');
    next.current = null;
  });
  return {
    box,
    /** Po příštím vykreslení ukáže řádek uprostřed. */
    center: () => {
      next.current = 'center';
    },
  };
}
