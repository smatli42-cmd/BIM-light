// Pojistka proti zacyklení knihovny průniků (polygon-clipping, RD-98). Když si výpočet po chybě v zaokrouhlení
// splete pořadí úseček, hledá souseda ve stromu (balíček splaytree) donekonečna: dvě spotřebované úsečky ukazují
// jedna na druhou a program zamrzne. Kroků jedním směrem za sebou nemůže být víc než položek stromu – víc jich
// znamená smyčku a pojistka vyhodí chybu, kterou `robust` (robust-clip.ts) řeší jako každou jinou chybu knihovny.
interface Tree {
  readonly size: number;
  next(node: unknown): unknown;
  prev(node: unknown): unknown;
}

const GUARDED = Symbol.for('bim-light.tree-guard');

/** Pohlídá kroky `next` / `prev` všech stromů dané třídy; opakované volání nic nepřidá. */
export function guardTree(proto: object): void {
  const p = proto as Tree & { [GUARDED]?: true };
  if (p[GUARDED]) return;
  Object.defineProperty(p, GUARDED, { value: true });
  const steps = { next: 0, prev: 0 };
  const guard = (way: 'next' | 'prev', other: 'next' | 'prev') => {
    const step = p[way];
    p[way] = function (this: Tree, node: unknown) {
      steps[other] = 0;
      if (++steps[way] > this.size + 2) {
        steps[way] = 0;
        throw new Error('Smyčka při hledání sousední úsečky');
      }
      return step.call(this, node);
    };
  };
  guard('next', 'prev');
  guard('prev', 'next');
}
