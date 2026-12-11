// Výchozí povrch materiálu (navrh-povrchove-srafy 4.2, 7): výběr z knihovny povrchů (strom, hledání),
// náhled vzorku s rozměrem dílce v mm skutečnosti, barva a natočení povrchu. Vše přes příkazy (základ 6).
import {
  categoryLabel,
  findAppearance,
  findHatch,
  LINES_TO_BLACK,
  mixColor,
  type Appearance,
  type Hatch,
  type Material,
} from '@bim-light/core';
import type { Session } from '../../session/session.ts';
import { HatchSwatch, modelSampleMm } from '../HatchSwatch.tsx';
import { AppearancePicker } from './AppearancePicker.tsx';

/** Popis dílce nebo rozteče: „dílec 140 × 4000 mm“. */
export function hatchSize(h: Hatch): string {
  const m = h.module;
  if (m) return `dílec ${m.width} × ${m.height} mm${m.joint ? `, spára ${m.joint}` : ''}`;
  const lines = h.families.flatMap((f) => (f.kind === 'lines' ? [f.spacing] : []));
  if (h.units === 'model' && lines.length) return `rozteč ${Math.min(...lines)} mm`;
  return 'kreslicí (mm na papíře)';
}

/** Náhled vybraného povrchu: vzorek šrafy v barvě povrchu, formát, natočení a barva (appearance.update). */
function AppearanceOptions(p: { s: Session; look: Appearance; hatch: Hatch | undefined }) {
  const { s, look, hatch } = p;
  const update = (key: string, value: unknown) =>
    s.run('appearance.update', { appearanceId: look.id, [key]: value });
  const lines = look.lineColor ?? mixColor(look.color, 0, LINES_TO_BLACK);
  return (
    <>
      <span class="row">
        <HatchSwatch hatch={hatch} lines={lines} fill={look.color} size={72} angle={look.angle} />
        <span class="muted" data-testid="material-surface-size">
          {categoryLabel(look.category)}
          {hatch ? ` · ${hatchSize(hatch)} · vzorek ${modelSampleMm(hatch) / 1000} m` : ' · jen barva'}
          {look.colorRef ? ` · ${look.colorRef}` : ''}
        </span>
      </span>
      <span class="muted">
        Úprava povrchu platí ve všech materiálech a přetřených plochách, které ho mají.
      </span>
      <label>
        Barva
        <input type="color" value={look.color} onChange={(e) => update('color', e.currentTarget.value)} />
      </label>
      <label>
        Natočení [°]
        <input
          type="number"
          data-testid="material-surface-angle"
          value={look.angle}
          step={15}
          onChange={(e) => update('angle', Number(e.currentTarget.value) || 0)}
        />
      </label>
    </>
  );
}

/** Výchozí povrch materiálu (navrh-povrchove-srafy 4.2): výběr z knihovny povrchů a jeho úprava. */
export function SurfaceHatchField({ s, m }: { s: Session; m: Material }) {
  const look = m.appearanceId ? findAppearance(s.model.display, m.appearanceId) : undefined;
  const hatch = look?.hatchId ? findHatch(s.model.display, look.hatchId) : undefined;
  return (
    <fieldset class="surface-hatch" data-testid="material-surface-hatch">
      <legend>Povrch</legend>
      <label>
        Povrch
        <span class="muted">barva a povrchová šrafa ve skutečných mm – fasáda, terasa, střecha</span>
        <AppearancePicker
          s={s}
          value={m.appearanceId ?? null}
          none="bez povrchu"
          testid="material-appearance"
          onPick={(id) => s.run('material.update', { materialId: m.id, appearanceId: id })}
        />
      </label>
      {look && <AppearanceOptions s={s} look={look} hatch={hatch} />}
    </fieldset>
  );
}
