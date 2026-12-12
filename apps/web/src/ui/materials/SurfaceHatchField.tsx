// Povrch materiálu (navrh-povrchove-srafy 4.2; pokyn uživatele 2026-12-12, Rozhodl Code 25–27): výběr
// výchozího povrchu z knihovny povrchů a přímo pole toho povrchu – barva, odstín, šrafa, formát, spára
// a natočení (appearance.update). Materiál bez povrchu nabídne „Vytvořit povrch“ z barvy materiálu.
// Šrafa řezu zůstává u materiálu (Rozhodl Code 28). Vše přes příkazy (základ 6).
import { findAppearance, type Material } from '@bim-light/core';
import type { Session } from '../../session/session.ts';
import { AppearanceEditor } from './AppearanceEditor.tsx';
import { AppearancePicker } from './AppearancePicker.tsx';

export function SurfaceHatchField({ s, m }: { s: Session; m: Material }) {
  const look = m.appearanceId ? findAppearance(s.model.display, m.appearanceId) : undefined;
  return (
    <fieldset class="surface-hatch" data-testid="material-surface-hatch">
      <legend>Povrch</legend>
      <label>
        Povrch
        <span class="muted">barva a povrchová šrafa ve skutečných mm – pohled, 3D, obklady</span>
        <AppearancePicker
          s={s}
          value={m.appearanceId ?? null}
          none="bez povrchu"
          testid="material-appearance"
          onPick={(id) => s.run('material.update', { materialId: m.id, appearanceId: id })}
        />
      </label>
      {look ? (
        <AppearanceEditor s={s} look={look} holder={{ materialId: m.id }} />
      ) : (
        <button
          type="button"
          data-testid="material-appearance-create"
          onClick={() => s.run('appearance.fromMaterial', { materialId: m.id })}
        >
          Vytvořit povrch z barvy materiálu
        </button>
      )}
    </fieldset>
  );
}
