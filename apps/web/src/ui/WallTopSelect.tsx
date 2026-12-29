// Seznam „Vršek“ stěny (připomínka uživatele 2026-11-29): Nepřipojeno, názvy podlaží, K desce, Ke střeše.
// Volby počítá jádro (wallTopChoices = dotaz wall.topChoices), stejné pro info box i panel nástroje Stěna.
import type { WallTopChoice } from '@bim-light/core';
import { MIXED, MixedOption } from './kit/mixed.tsx';

/** Hodnota volby v seznamu: height, storey:N, slab, roof. */
export const choiceValue = (c: WallTopChoice): string =>
  c.kind === 'storey' ? `storey:${c.storeys}` : c.kind;

export function WallTopSelect(p: {
  choices: readonly WallTopChoice[];
  /** undefined = vybrané stěny se liší. */
  value: string | undefined;
  testid: string;
  onPick: (c: WallTopChoice) => void;
}) {
  return (
    <label>
      Vršek
      <select
        data-testid={p.testid}
        value={p.value ?? MIXED}
        onChange={(e) => {
          const c = p.choices.find((x) => choiceValue(x) === e.currentTarget.value);
          if (c) p.onPick(c);
        }}
      >
        <MixedOption on={p.value === undefined} />
        {p.choices.map((c) => (
          <option key={choiceValue(c)} value={choiceValue(c)}>
            {c.label}
          </option>
        ))}
      </select>
    </label>
  );
}
