// Velikosti textů a značek na papíře projektu (základ 29) v kartě okna Nastavení zobrazení. Platí, dokud je styl
// u své položky nemá jinak. Příkaz display.setPaperSizes, jedno pole = jeden krok Zpět.
import { effectivePaperSizes, type PaperSizes } from '@bim-light/core';
import type { Session } from '../../session/session.ts';
import { Chevron } from '../kit/Chevron.tsx';
import { Popover } from '../kit/Popover.tsx';
import { NumberInput } from '../NumberInput.tsx';
import { slovo } from '../../session/sada-okna.ts';

type Field = readonly [key: keyof PaperSizes, label: string];

const GROUPS: readonly (readonly [string, readonly Field[]])[] = [
  ['Popisy', [['labelText', 'Popis prvku']]],
  [
    'Kóty',
    [
      ['dimensionText', 'Číslo kóty'],
      ['dimensionTick', 'Zakončení kóty'],
      ['dimensionTextGap', 'Číslo nad čarou'],
      ['extensionGap', 'Odkazová čára od prvku'],
      ['extensionOvershoot', 'Přesah odkazové čáry'],
    ],
  ],
  [
    'Výškové kóty',
    [
      ['levelMark', 'Značka'],
      ['levelText', 'Text'],
    ],
  ],
  [
    'Místnosti',
    [
      ['roomNumberText', 'Číslo místnosti'],
      ['roomText', 'Ostatní řádky razítka'],
      ['roomLineSpacing', 'Řádkování (násobek výšky)'],
    ],
  ],
  [
    'Elektro',
    [
      ['electroSymbol', 'Značka'],
      ['electroText', 'Označení a výška'],
    ],
  ],
  [
    'Výkres obkladu',
    [
      ['legendSwatch', 'Vzorek v rozpisce'],
      ['legendRowGap', 'Mezera řádků rozpisky'],
      ['tileOriginMark', 'Křížek počátku spár'],
    ],
  ],
];

export function PaperSizesCard({ s }: { s: Session }) {
  const values = effectivePaperSizes(s.model.display.paperSizes);
  return (
    <Popover
      card
      class="btn"
      testid="paper-sizes"
      panelClass="paper-sizes"
      button={
        <>
          Velikosti na papíře <Chevron />
        </>
      }
    >
      {() => (
        <>
          <p class="muted">
            V mm na papíře, stejné v každém měřítku.{' '}
            {slovo('Styl může mít svou velikost jinak.', 'Sada může mít svou velikost jinak.')}
          </p>
          {GROUPS.map(([title, fields]) => (
            <section key={title}>
              <h5>{title}</h5>
              {fields.map(([key, label]) => (
                <label key={key} class="field-row">
                  <span>{label}</span>
                  <NumberInput
                    testid={`paper-size-${key}`}
                    value={values[key]}
                    onSet={(v) => s.run('display.setPaperSizes', { paperSizes: { [key]: v } })}
                  />
                </label>
              ))}
            </section>
          ))}
        </>
      )}
    </Popover>
  );
}
