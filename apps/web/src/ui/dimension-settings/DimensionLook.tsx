// Barva a typ čáry kót (STAV-interier 4, pokyn uživatele 2026-12-12 „vlastni kotovaci styl vcetne barvy
// kot“). Barva se zapíše do čar, zakončení i čísla, typ čáry do
// kótovací a odkazových čar; null = podle grafiky stylu. Zakončení zůstává plné.
import { LineTypePicker } from '../line-pick/LinePickers.tsx';
import { dimensionFieldLabel, type DimensionForm, type LineType } from '@bim-light/core';
import { slovo } from '../../session/sada-okna.ts';

type P = {
  dim: DimensionForm;
  onSet: (p: Partial<DimensionForm>) => void;
};

/** Typ čáry kót: výběr s náhledem (ED2b). */
function LineTypeRow({ dim, onSet }: P) {
  return (
    <div class="dim-row">
      {dimensionFieldLabel('lineType')}
      <LineTypePicker
        value={dim.lineType ?? 'solid'}
        testid="dim-lineType"
        nullLabel={null}
        on={(t) => onSet({ lineType: t === 'solid' ? null : (t as LineType) })}
      />
    </div>
  );
}

export function DimensionLook({ dim, onSet }: P) {
  return (
    <>
      <div class="dim-row dim-color-row">
        {dimensionFieldLabel('color')}
        {dim.color == null ? (
          <span class="dim-color-note">{slovo('podle stylu', 'podle sady')}</span>
        ) : (
          <button
            type="button"
            data-testid="dim-color-style"
            title={slovo(
              'Zrušit vlastní barvu – kóty podle grafiky stylu',
              'Zrušit vlastní barvu – kóty podle grafiky sady',
            )}
            onClick={() => onSet({ color: null })}
          >
            Podle stylu
          </button>
        )}
        <input
          type="color"
          data-testid="dim-color"
          title={slovo('Barva kót v tomto stylu', 'Barva kót v této sadě')}
          value={dim.color ?? '#000000'}
          onChange={(e) => onSet({ color: e.currentTarget.value })}
        />
      </div>
      <LineTypeRow dim={dim} onSet={onSet} />
    </>
  );
}
