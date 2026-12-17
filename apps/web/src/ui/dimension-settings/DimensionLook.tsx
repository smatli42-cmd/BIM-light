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
      <div class="dim-row dim-color-row">
        {labels.color}
        {dim.color == null ? (
          <span class="dim-color-note">podle stylu</span>
        ) : (
          <button
            type="button"
            data-testid="dim-color-style"
            title="Zrušit vlastní barvu – kóty podle grafiky stylu"
            onClick={() => onSet({ color: null })}
          >
            Podle stylu
          </button>
        )}
        <input
          type="color"
          data-testid="dim-color"
          title="Barva kót v tomto stylu"
          value={dim.color ?? '#000000'}
          onChange={(e) => onSet({ color: e.currentTarget.value })}
        />
      </div>
      <LineTypeRow dim={dim} labels={labels} onSet={onSet} />
    </>
  );
}
