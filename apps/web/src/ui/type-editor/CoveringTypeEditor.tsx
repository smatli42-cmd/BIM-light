// Vlastnosti typu úpravy povrchu v okně typů (prvky stavby 9; Ardit Správce typů, Revit Type Properties):
// pole generovaná z popisu parametrů příkazu coveringType.update (základ 15) – název, druh, materiál, povrch,
// zarovnání spárořezu, výrobce a výrobek. Barvu, odstín, formát dlaždic, spáru, vazbu a natočení má povrch
// (Rozhodl Code 24): sekce Povrch ukazuje přímo jeho pole (appearance.update, Rozhodl Code 25), sdílený
// povrch nabídne vlastní kopii (Rozhodl Code 26). Každá změna = jeden příkaz s Undo (základ 6).
import {
  COVERING_KIND_LABELS,
  COVERING_KIND_PLACES,
  COVERING_KINDS,
  COVERING_TYPE_FIELDS,
  coveringAppearance,
  coveringTypePlaces,
  coveringTypeUsage,
  TILE_ALIGN_LABELS,
  TILED_KINDS,
  type CoveringType,
} from '@bim-light/core';
import { useState } from 'preact/hooks';
import type { Session } from '../../session/session.ts';
import { SchemaForm, type FieldOption } from '../SchemaForm.tsx';
import { COVERINGS_TAB } from './covering-tab.ts';
import { MaterialPicker } from '../materials/MaterialPicker.tsx';
import { AppearanceEditor } from '../materials/AppearanceEditor.tsx';
import { AppearancePicker } from '../materials/AppearancePicker.tsx';

const LABELS: Record<string, string> = {
  name: 'Název typu',
  kind: 'Druh',
  materialId: 'Materiál',
  appearanceId: 'Povrch',
  align: 'Zarovnání spárořezu',
  manufacturer: 'Výrobce',
  product: 'Výrobek',
};

const opts = (labels: Readonly<Record<string, string>>): FieldOption[] =>
  Object.entries(labels).map(([value, label]) => ({ value, label }));

const KIND_OPTIONS = opts(Object.fromEntries(COVERING_KINDS.map((k) => [k, COVERING_KIND_LABELS[k]])));

/** Pole typu; zarovnání jen u druhů se spárořezem. */
const fieldsOf = (t: CoveringType) => {
  const { align, ...rest } = COVERING_TYPE_FIELDS;
  return TILED_KINDS.includes(t.kind) ? { ...rest, align } : rest;
};

/** Sekce Povrch: platný povrch typu (vlastní, jinak výchozí povrch materiálu) a jeho pole. */
function LookSection({ s, t }: { s: Session; t: CoveringType }) {
  const look = coveringAppearance(s.model, t);
  return (
    <fieldset class="surface-hatch" data-testid="covering-type-look">
      <legend>Povrch{t.appearanceId ? '' : ' (výchozí povrch materiálu)'}</legend>
      {look ? (
        <AppearanceEditor s={s} look={look} holder={{ coveringTypeId: t.id }} grid={t.kind === 'ceiling'} />
      ) : (
        <p class="muted">Bez povrchu – barva materiálu. Povrch vyberte výše.</p>
      )}
    </fieldset>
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
        fields={fieldsOf(t)}
        labels={LABELS}
        value={{
          ...t,
          materialId: t.materialId ?? '',
          appearanceId: t.appearanceId ?? '',
          align: t.align ?? 'corner',
        }}
        options={{ kind: KIND_OPTIONS, align: opts(TILE_ALIGN_LABELS) }}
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
          appearanceId: (v) => (
            <AppearancePicker
              s={s}
              value={v ? String(v) : null}
              none="podle materiálu"
              testid="field-appearanceId"
              onPick={(id) => update('appearanceId', id)}
            />
          ),
        }}
        onChange={update}
      />
      <LookSection s={s} t={t} />
      {t.source && <p class="muted">Z knihovny úprav ({t.source.itemId}).</p>}
      <Delete s={s} t={t} />
    </div>
  );
}
