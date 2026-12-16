// Barva a typ čáry kót (STAV-interier 4, pokyn uživatele 2026-12-12 „vlastni kotovaci styl vcetne barvy
// kot“). Barva null = z grafiky stylu (kategorie kót, u kót skříně položka Kóty
// skříně); typ čáry null = plná. Zakončení zůstává plné.
import { LineTypePicker } from '../line-pick/LinePickers.tsx';
import { type DimensionSettings, type LineType } from '@bim-light/core';

type Dim = DimensionSettings;
type P = {
  dim: Dim;
  labels: Readonly<Record<keyof Dim, string>>;
  onSet: (p: Partial<Dim>) => void;
};

/** Typ čáry kót: výběr s náhledem (ED2b). */
function LineTypeRow({ dim, labels, onSet }: P) {
  return (
    <div class="dim-row">
      {labels.lineType}
      <LineTypePicker
        value={dim.lineType ?? 'solid'}
        testid="dim-lineType"
        nullLabel={null}
        on={(t) => onSet({ lineType: t === 'solid' ? null : (t as LineType) })}
      />
    </div>
  );
}

export function DimensionLook({ dim, labels, onSet }: P) {
  return (
    <>
      <label class="dim-row">
        {labels.color}
        <input
          type="checkbox"
          data-testid="dim-color-own"
          title="Vlastní barva kót (jinak podle grafiky stylu)"
          checked={dim.color != null}
          onChange={(e) => onSet({ color: e.currentTarget.checked ? '#000000' : null })}
        />
        {dim.color != null && (
          <input
            type="color"
            data-testid="dim-color"
            value={dim.color}
            onChange={(e) => onSet({ color: e.currentTarget.value })}
          />
        )}
      </label>
      <LineTypeRow dim={dim} labels={labels} onSet={onSet} />
    </>
  );
}
