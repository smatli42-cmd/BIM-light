// Pomocníci testů Obsahu (seznamy Projekt a Pohledy): nabídka ⋯ řádku, hledání a všechny prvky se značkou.
import { act } from 'preact/test-utils';
import type { panel } from './panel.tsx';
import { fire, must, type El } from './tiny-dom.ts';

type Panel = ReturnType<typeof panel>;

export function contents(p: Panel) {
  return {
    ...p,
    /** ⋯ na řádku: poslední tlačítko téhož řádku. */
    more: (id: string) => {
      act(() => fire(must(p.el(id).parentNode?.childNodes.at(-1)), 'click'));
      return p.show();
    },
    search: (q: string) => ((p.el('cl-search').value = q), p.fire('cl-search', 'input')),
    every: (id: string) => {
      const go = (n: El): El[] => [
        ...(n.getAttribute('data-testid') === id ? [n] : []),
        ...n.childNodes.flatMap(go),
      ];
      return go(p.el('contents'));
    },
  };
}
