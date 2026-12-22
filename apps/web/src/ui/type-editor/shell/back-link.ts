// Opačný směr (docs/maketa-editor-typu.md, pravidlo 2): díl nebo kóta pod myší v náhledu označí svůj řádek pole;
// je-li jeho sekce zavřená, označí její hlavičku.
import type { RefObject } from 'preact';
import { useLayoutEffect } from 'preact/hooks';
import { bestMatch } from './keys.ts';

function best(root: Element, attr: 'data-k' | 'data-keys', d: string): HTMLElement | undefined {
  const all = [...root.querySelectorAll<HTMLElement>(`.ts-sections [${attr}]`)];
  return all[
    bestMatch(
      d,
      all.map((el) => el.getAttribute(attr) ?? ''),
    )
  ];
}

/** Řádek pole dílu `d`, jinak hlavička jeho sekce. */
export const fieldOf = (root: Element, d: string): HTMLElement | undefined =>
  best(root, 'data-k', d) ?? best(root, 'data-keys', d);

/** Drží značku (data-back) na poli dílu `d`. */
export function useBackLink(root: RefObject<HTMLElement | null>, d: string | null) {
  useLayoutEffect(() => {
    const el = d && root.current ? fieldOf(root.current, d) : undefined;
    el?.setAttribute('data-back', '');
    return () => el?.removeAttribute('data-back');
  });
}
