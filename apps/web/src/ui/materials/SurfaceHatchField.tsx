// Povrchová šrafa materiálu (navrh-povrchove-srafy 4.2, 7): výběr šrafy (modelové nahoře), natočení, pero
// a náhled vzorku s rozměrem dílce v mm skutečnosti. Vše přes material.update (základ 6).
import { HATCH_LIBRARY, materialLines, type Hatch, type Material } from '@bim-light/core';
import type { Session } from '../../session/session.ts';
import { HatchSwatch, modelSampleMm } from '../HatchSwatch.tsx';

/** Šrafy k výběru: projekt + knihovna, modelové (mm skutečnosti) první. */
function hatchOptions(s: Session): Hatch[] {
  const byId = new Map<string, Hatch>();
  for (const h of [...HATCH_LIBRARY, ...Object.values(s.model.display.hatches)]) byId.set(h.id, h);
  const all = [...byId.values()].filter((h) => h.id !== 'hatch.bez-srafy');
  const model = all.filter((h) => h.units === 'model');
  return [...model, ...all.filter((h) => h.units !== 'model')];
}

/** Popis dílce nebo rozteče: „dílec 140 × 4000 mm“. */
export function hatchSize(h: Hatch): string {
  const m = h.module;
  if (m) return `dílec ${m.width} × ${m.height} mm${m.joint ? `, spára ${m.joint}` : ''}`;
  const lines = h.families.flatMap((f) => (f.kind === 'lines' ? [f.spacing] : []));
  if (h.units === 'model' && lines.length) return `rozteč ${Math.min(...lines)} mm`;
  return 'kreslicí (mm na papíře)';
}

/** Náhled vzorku s rozměrem dílce, natočení a pero vybrané povrchové šrafy. */
function SurfaceHatchOptions(p: {
  m: Material;
  hatch: Hatch;
  update: (key: string, value: unknown) => void;
}) {
  const { m, hatch, update } = p;
  const angle = m.surfaceHatchAngle ?? 0;
  return (
    <>
      <span class="row">
        <HatchSwatch hatch={hatch} lines={materialLines(m)} fill="#ffffff" size={72} angle={angle} />
        <span class="muted" data-testid="material-surface-size">
          {hatchSize(hatch)}
          {hatch.units === 'model' ? ` · vzorek ${modelSampleMm(hatch) / 1000} m` : ''}
        </span>
      </span>
      <label>
        Natočení [°]
        <input
          type="number"
          data-testid="material-surface-angle"
          value={angle}
          step={15}
          onChange={(e) => update('surfaceHatchAngle', Number(e.currentTarget.value) || 0)}
        />
      </label>
      <label>
        Pero
        <input
          type="number"
          min={1}
          max={7}
          value={m.surfaceHatchPen ?? 1}
          onChange={(e) => update('surfaceHatchPen', Math.max(1, Math.round(Number(e.currentTarget.value))))}
        />
      </label>
    </>
  );
}

export function SurfaceHatchField({ s, m }: { s: Session; m: Material }) {
  const update = (key: string, value: unknown) =>
    s.run('material.update', { materialId: m.id, [key]: value });
  const options = hatchOptions(s);
  const id = m.surfaceHatchId ?? '';
  const hatch = options.find((h) => h.id === id);
  return (
    <fieldset class="surface-hatch" data-testid="material-surface-hatch">
      <legend>Povrchová šrafa</legend>
      <label>
        Šrafa
        <span class="muted">fasáda, terasa, střecha – vzor ve skutečných mm</span>
        <select
          data-testid="material-surface-hatch-id"
          value={id}
          onChange={(e) => update('surfaceHatchId', e.currentTarget.value || null)}
        >
          <option value="">bez povrchové šrafy</option>
          {options.map((h) => (
            <option key={h.id} value={h.id}>
              {h.units === 'model' ? '▦ ' : ''}
              {h.name}
            </option>
          ))}
        </select>
      </label>
      {hatch && <SurfaceHatchOptions m={m} hatch={hatch} update={update} />}
    </fieldset>
  );
}
