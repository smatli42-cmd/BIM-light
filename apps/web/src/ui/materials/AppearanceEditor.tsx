// Úprava povrchu z kontextu (pokyn uživatele 2026-12-12, Rozhodl Code 24–26): barva, odstín NCS / RAL, šrafa,
// formát dílce, spára, barva spáry a natočení jednoho povrchu. Stejný editor je u materiálu, u typu úpravy
// povrchu i v záložce Povrchy; zápis je vždy appearance.update do jednoho povrchu (jedno místo dat, Undo,
// AI totéž). Sdílený povrch ukáže, kdo ho používá, a nabídne „Vlastní kopii“ (appearance.own).
import {
  appearanceHatch,
  appearanceUsage,
  categoryLabel,
  HATCH_LIBRARY,
  LINES_TO_BLACK,
  mixColor,
  patternPitch,
  TILE_BOND_LABELS,
  type Appearance,
  type Hatch,
} from '@bim-light/core';
import type { Session } from '../../session/session.ts';
import { HatchSwatch, modelSampleMm } from '../HatchSwatch.tsx';
import { hatchSize } from './hatch-size.ts';

/** Kdo povrch drží v kontextu editoru (materiál nebo typ úpravy) – pro „Vlastní kopii“. */
export type AppearanceHolder = { materialId: string } | { coveringTypeId: string };

/** Popisky formátu; u kazetového podhledu rastr os a šířka profilu. */
const FORMAT_LABELS = { width: 'Šířka dílce (mm)', height: 'Výška dílce (mm)', joint: 'Spára (mm)' };
const GRID_LABELS = {
  width: 'Rastr – šířka (mm)',
  height: 'Rastr – délka (mm)',
  joint: 'Šířka profilu (mm)',
};

/** Modelové šrafy projektu a knihovny (povrchová šrafa ve skutečných mm). */
function modelHatches(s: Session): Hatch[] {
  const own = Object.values(s.model.display.hatches);
  const ids = new Set(own.map((h) => h.id));
  return [...own, ...HATCH_LIBRARY.filter((h) => !ids.has(h.id))].filter((h) => h.units === 'model');
}

/** „Používá: 3 materiály, 2 úpravy, 4 plochy“ (Rozhodl Code 26). */
export function usageText(s: Session, id: string): { text: string; total: number } {
  const u = appearanceUsage(s.model, id);
  const parts = [
    u.materials && `${u.materials} ${u.materials === 1 ? 'materiál' : 'materiály'}`,
    u.types && `${u.types} ${u.types === 1 ? 'úprava' : 'úpravy'}`,
    u.faces && `${u.faces} ${u.faces === 1 ? 'plocha' : 'plochy'}`,
  ].filter(Boolean);
  return {
    text: parts.length ? `Používá: ${parts.join(', ')}` : 'Zatím nepoužitý',
    total: u.materials + u.types + u.faces,
  };
}

function Usage(p: { s: Session; look: Appearance; holder?: AppearanceHolder | undefined }) {
  const { text, total } = usageText(p.s, p.look.id);
  const own = () => p.holder && p.s.run('appearance.own', { appearanceId: p.look.id, ...p.holder });
  return (
    <p class="muted appearance-usage" data-testid="appearance-usage">
      {text}
      {total > 1 && ' – změna se projeví u všech.'}
      {p.holder && total > 1 && (
        <button type="button" data-testid="appearance-own" onClick={own}>
          Vlastní kopie
        </button>
      )}
    </p>
  );
}

function Preview({ s, look }: { s: Session; look: Appearance }) {
  const hatch = appearanceHatch(s.model.display, look) ?? undefined;
  const lines = look.lineColor ?? mixColor(look.color, 0, LINES_TO_BLACK);
  return (
    <span class="row">
      <HatchSwatch hatch={hatch} lines={lines} fill={look.color} size={72} angle={look.angle} />
      <span class="muted" data-testid="appearance-size">
        {categoryLabel(look.category)}
        {hatch ? ` · ${hatchSize(hatch)} · vzorek ${modelSampleMm(hatch) / 1000} m` : ' · jen barva'}
        {look.colorRef ? ` · ${look.colorRef}` : ''}
      </span>
    </span>
  );
}

function num(label: string, value: number, testid: string, set: (v: number) => void, step = 1) {
  return (
    <label>
      {label}
      <input
        type="number"
        data-testid={testid}
        value={value}
        step={step}
        onChange={(e) => {
          const v = Number(e.currentTarget.value);
          if (Number.isFinite(v)) set(v);
        }}
      />
    </label>
  );
}

/** Formát dílce (šrafa z dílců) nebo rozteč čar (čárová šrafa). */
function SizeFields(p: { s: Session; look: Appearance; hatch: Hatch | null; grid: boolean }) {
  const { s, look, hatch } = p;
  const update = (k: string, v: unknown) => s.run('appearance.update', { appearanceId: look.id, [k]: v });
  const m = hatch?.module;
  if (!hatch) return null;
  if (!m) {
    const base = appearanceHatch(s.model.display, { ...look, scale: 1 });
    const pitch = base ? patternPitch(base) : 0;
    const scale = look.scale ?? 1;
    return num('Rozteč čar (mm)', Math.round(pitch * scale), 'appearance-spacing', (v) =>
      update('scale', pitch > 0 && v > 0 ? v / pitch : null),
    );
  }
  const L = p.grid ? GRID_LABELS : FORMAT_LABELS;
  const format = (k: string) => (v: number) => update('format', { [k]: v });
  return (
    <>
      {num(L.width, m.width, 'appearance-width', format('width'))}
      {num(L.height, m.height, 'appearance-height', format('height'))}
      {num(L.joint, m.joint, 'appearance-joint', format('joint'))}
      <label>
        Vazba
        <select
          data-testid="appearance-bond"
          value={m.bond ?? 'stack'}
          onChange={(e) => update('format', { bond: e.currentTarget.value })}
        >
          {Object.entries(TILE_BOND_LABELS).map(([v, l]) => (
            <option key={v} value={v}>
              {l}
            </option>
          ))}
        </select>
      </label>
    </>
  );
}

function HatchSelect({ s, look }: { s: Session; look: Appearance }) {
  return (
    <label>
      Šrafa
      <select
        data-testid="appearance-hatch"
        value={look.hatchId ?? ''}
        onChange={(e) =>
          s.run('appearance.update', { appearanceId: look.id, hatchId: e.currentTarget.value || null })
        }
      >
        <option value="">jen barva</option>
        {modelHatches(s).map((h) => (
          <option key={h.id} value={h.id}>
            {h.name}
          </option>
        ))}
      </select>
    </label>
  );
}

function LookFields(p: { s: Session; look: Appearance; grid: boolean }) {
  const { s, look } = p;
  const update = (k: string, v: unknown) => s.run('appearance.update', { appearanceId: look.id, [k]: v });
  const hatch = appearanceHatch(s.model.display, look);
  const lines = look.lineColor ?? mixColor(look.color, 0, LINES_TO_BLACK);
  return (
    <>
      <label>
        Barva
        <input
          type="color"
          data-testid="appearance-color"
          value={look.color}
          onChange={(e) => update('color', e.currentTarget.value)}
        />
      </label>
      <label>
        Odstín (NCS / RAL)
        <input
          type="text"
          data-testid="appearance-colorref"
          value={look.colorRef ?? ''}
          placeholder="RAL 9010"
          onChange={(e) => update('colorRef', e.currentTarget.value)}
        />
      </label>
      <HatchSelect s={s} look={look} />
      <SizeFields s={s} look={look} hatch={hatch} grid={p.grid} />
      {hatch && (
        <label>
          {hatch.module ? (p.grid ? 'Barva profilu' : 'Barva spáry') : 'Barva čar'}
          <input
            type="color"
            data-testid="appearance-linecolor"
            value={lines}
            onChange={(e) => update('lineColor', e.currentTarget.value)}
          />
        </label>
      )}
      {hatch && num('Natočení (°)', look.angle, 'appearance-angle', (v) => update('angle', v), 15)}
    </>
  );
}

/** Pole jednoho povrchu; `holder` = materiál nebo typ úpravy, odkud se edituje; `grid` = kazetový podhled. */
export function AppearanceEditor(p: {
  s: Session;
  look: Appearance;
  holder?: AppearanceHolder | undefined;
  grid?: boolean;
}) {
  return (
    <div class="appearance-editor" data-testid="appearance-editor">
      <Preview s={p.s} look={p.look} />
      <Usage s={p.s} look={p.look} holder={p.holder} />
      <LookFields s={p.s} look={p.look} grid={!!p.grid} />
    </div>
  );
}
