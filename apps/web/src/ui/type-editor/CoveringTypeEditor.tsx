// Vlastnosti typu úpravy povrchu v okně typů (prvky stavby 9; Ardit Správce typů, Revit Type Properties):
// pole generovaná z popisu parametrů příkazu coveringType.update (základ 15) – název, druh, materiál
// a u obkladu, dlažby, soklu a kazetového podhledu formát, spára, barva spáry, zarovnání, vazba, natočení;
// kód odstínu NCS / RAL, výrobce a výrobek jsou jen informace pro výpis (barvu dává materiál).
// Každá změna = jeden příkaz s Undo (základ 6). Kopie, smazání (používaný typ jen s náhradou).
import {
  COVERING_KIND_LABELS,
  COVERING_KIND_PLACES,
  COVERING_KINDS,
  COVERING_TYPE_FIELDS,
  coveringTypePlaces,
  coveringTypeUsage,
  DEFAULT_TILE,
  TILE_ALIGN_LABELS,
  TILE_BOND_LABELS,
  TILE_FIELDS,
  TILE_REQUIRED_KINDS,
  TILED_KINDS,
  type CoveringType,
} from '@bim-light/core';
import { useState } from 'preact/hooks';
import type { Session } from '../../session/session.ts';
import { SchemaForm, type FieldOption } from '../SchemaForm.tsx';
import { COVERINGS_TAB } from './covering-tab.ts';
import { MaterialPicker } from '../materials/MaterialPicker.tsx';

const LABELS: Record<string, string> = {
  name: 'Název typu',
  kind: 'Druh',
  materialId: 'Materiál',
  shade: 'Kód odstínu (NCS / RAL)',
  manufacturer: 'Výrobce',
  product: 'Výrobek',
  width: 'Šířka dlaždice (mm)',
  height: 'Výška dlaždice (mm)',
  joint: 'Spára (mm)',
  jointColor: 'Barva spáry',
  align: 'Zarovnání',
  bond: 'Vazba',
  rotation: 'Natočení (°)',
};

/** U kazetového podhledu je formát rastr profilů a spára šířka profilu. */
const GRID_LABELS: Record<string, string> = {
  width: 'Rastr – šířka (mm)',
  height: 'Rastr – délka (mm)',
  joint: 'Šířka profilu (mm)',
  jointColor: 'Barva profilu',
};

const opts = (labels: Readonly<Record<string, string>>): FieldOption[] =>
  Object.entries(labels).map(([value, label]) => ({ value, label }));

const KIND_OPTIONS = opts(Object.fromEntries(COVERING_KINDS.map((k) => [k, COVERING_KIND_LABELS[k]])));

function TileFields({ s, t }: { s: Session; t: CoveringType }) {
  const required = TILE_REQUIRED_KINDS.includes(t.kind);
  const set = (tile: unknown) => s.run('coveringType.update', { typeId: t.id, tile });
  return (
    <>
      {!required && (
        <label class="check">
          <input
            type="checkbox"
            data-testid="covering-type-grid"
            checked={!!t.tile}
            onChange={(e) => set(e.currentTarget.checked ? { width: 600, height: 600, joint: 24 } : null)}
          />
          Kazetový podhled (rastr)
        </label>
      )}
      {t.tile && (
        <SchemaForm
          fields={TILE_FIELDS}
          labels={t.kind === 'ceiling' ? { ...LABELS, ...GRID_LABELS } : LABELS}
          value={{ ...DEFAULT_TILE, ...t.tile }}
          options={{ align: opts(TILE_ALIGN_LABELS), bond: opts(TILE_BOND_LABELS) }}
          onChange={(k, v) => set({ [k]: v })}
        />
      )}
    </>
  );
}

/** Náhrada používaného typu při smazání (jen typy pro stejná místa, nebo bez úpravy). */
function Replacement(p: { others: readonly CoveringType[]; by: string; onBy: (v: string) => void }) {
  return (
    <label>
      Náhrada při smazání
      <select
        data-testid="covering-type-replacement"
        value={p.by}
        onChange={(e) => p.onBy(e.currentTarget.value)}
      >
        <option value="">bez úpravy</option>
        {p.others.map((o) => (
          <option key={o.id} value={o.id}>
            {o.name}
          </option>
        ))}
      </select>
    </label>
  );
}

function Delete({ s, t }: { s: Session; t: CoveringType }) {
  const used = coveringTypeUsage(s.model, t.id);
  const places = [...coveringTypePlaces(s.model, t.id)];
  const others = Object.values(s.model.coveringTypes).filter(
    (x) => x.id !== t.id && places.every((p) => COVERING_KIND_PLACES[x.kind].includes(p)),
  );
  const [by, setBy] = useState(others.find((x) => x.kind === t.kind)?.id ?? '');
  return (
    <>
      <p class="muted" data-testid="covering-type-usage">
        Používá {used} místností – změna je přepočítá.
      </p>
      {used > 0 && <Replacement others={others} by={by} onBy={setBy} />}
      <div class="row-buttons">
        <button
          data-testid="covering-type-duplicate"
          onClick={() => pickNew(s, s.run('coveringType.duplicate', { typeId: t.id }))}
        >
          Kopie
        </button>
        <button
          data-testid="covering-type-delete"
          onClick={() => {
            const r = s.run('coveringType.delete', {
              typeId: t.id,
              ...(used > 0 && { replacementId: by || null }),
            });
            if (r.ok) pickNew(s, { ok: true, created: [by || others[0]?.id || COVERINGS_TAB] });
          }}
        >
          Smazat
        </button>
      </div>
    </>
  );
}

/** Po vytvoření nového typu ho vybere v okně. */
export function pickNew(s: Session, r: { ok: boolean; created?: readonly string[] }) {
  const id = r.ok ? r.created?.[0] : undefined;
  if (id) {
    s.typeEditor = id;
    s.changed();
  }
}

export function CoveringTypeEditor({ s, t }: { s: Session; t: CoveringType }) {
  const update = (k: string, v: unknown) =>
    s.run('coveringType.update', { typeId: t.id, [k]: k === 'materialId' && v === '' ? null : v });
  return (
    <div class="te-props" data-testid="covering-type-editor">
      <SchemaForm
        fields={COVERING_TYPE_FIELDS}
        labels={LABELS}
        value={{ ...t, materialId: t.materialId ?? '' }}
        options={{ kind: KIND_OPTIONS }}
        custom={{
          materialId: (v, set) => (
            <MaterialPicker
              s={s}
              testid="field-materialId"
              label="materiál úpravy"
              value={String(v ?? '')}
              empty="bez materiálu"
              onPick={set}
            />
          ),
        }}
        onChange={update}
      />
      {TILED_KINDS.includes(t.kind) && <TileFields s={s} t={t} />}
      {t.source && <p class="muted">Z knihovny úprav ({t.source.itemId}).</p>}
      <Delete s={s} t={t} />
    </div>
  );
}
