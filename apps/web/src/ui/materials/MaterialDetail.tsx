// Vlastnosti materiálu (panel Materiály i záložka Materiály v Editoru typů; podle Arditu): pole z popisu
// parametrů (základ 15b), priorita spojování, fyzikální vlastnosti s jednotkami, Použití, Duplikovat,
// Smazat s náhradou. Vše přes příkazy material.* (základ 6).
import {
  HATCH_LIBRARY,
  MATERIAL_FIELDS,
  MATERIAL_PHYSICS,
  materialFill,
  materialLines,
  materialUsage,
  type Id,
  type Material,
} from '@bim-light/core';
import { useState } from 'preact/hooks';
import { openPriorities } from '../../session/priorities-dialog.ts';
import type { Session } from '../../session/session.ts';
import { LevelSelect } from '../priorities/LevelList.tsx';
import { SchemaForm } from '../SchemaForm.tsx';
import { flag } from '../../flags.ts';
import { SurfaceHatchField } from './SurfaceHatchField.tsx';

const LABELS: Record<string, string> = {
  name: 'Název',
  category: 'Kategorie',
  color: 'Barva',
  hatchId: 'Šrafa',
  hatchPen: 'Pero šrafy',
  lineColor: 'Barva čar 2D',
  fillColor: 'Barva výplně 2D',
  transparent3D: 'Průhledný ve 3D',
  note: 'Poznámka',
  ...Object.fromEntries(MATERIAL_PHYSICS.map((p) => [p.key, `${p.label} [${p.unit}]`])),
};

const pickFields = (keys: readonly string[]) =>
  Object.fromEntries(keys.map((k) => [k, MATERIAL_FIELDS[k] as (typeof MATERIAL_FIELDS)[string]]));

/** Vzhled (nahoře) a fyzika + poznámka (pod prioritou spojování). */
const LOOK = pickFields([
  'name',
  'category',
  'color',
  'hatchId',
  'hatchPen',
  'lineColor',
  'fillColor',
  'transparent3D',
]);
const PHYSICS = pickFields([...MATERIAL_PHYSICS.map((p) => p.key), 'note']);

/** Šrafa řezu jen kreslicí (navrh-povrchove-srafy, Rozhodl Code 2); modelové patří do povrchové šrafy. */
const HATCH_OPTIONS = HATCH_LIBRARY.filter((h) => h.units !== 'model').map((h) => ({
  value: h.id,
  label: `${h.order}. ${h.name}`,
}));

/** Úroveň priority spojování materiálu a odkaz na okno Nastavení → Priority spojování. */
function JoinLevelField({ s, m }: { s: Session; m: Material }) {
  return (
    <>
      <label>
        Priorita spojování
        <span class="muted">spoje stěn: úroveň výš projede nižší</span>
        <LevelSelect s={s} m={m} testid="material-join-level" />
      </label>
      <button data-testid="material-priorities" onClick={() => openPriorities(s)}>
        Priority spojování…
      </button>
    </>
  );
}

function Delete(p: { s: Session; m: Material; onDeleted?: () => void }) {
  const { s, m } = p;
  const use = materialUsage(s.model, m.id);
  const others = Object.values(s.model.materials).filter((x) => x.id !== m.id);
  const [replacement, setReplacement] = useState(others[0]?.id ?? '');
  const remove = () => {
    const r = s.run('material.delete', {
      materialId: m.id,
      ...(use.types > 0 ? { replacementId: replacement } : {}),
    });
    if (r.ok) p.onDeleted?.();
  };
  return (
    <>
      {use.types > 0 && (
        <label>
          Náhrada při smazání
          <select
            data-testid="material-replacement"
            value={replacement}
            onChange={(e) => setReplacement(e.currentTarget.value)}
          >
            {others.map((o) => (
              <option key={o.id} value={o.id}>
                {o.name}
              </option>
            ))}
          </select>
        </label>
      )}
      <button data-testid="material-delete" class="danger" onClick={remove}>
        {use.types > 0 ? 'Smazat s náhradou' : 'Smazat'}
      </button>
    </>
  );
}

export function MaterialDetail(p: {
  s: Session;
  m: Material;
  onDuplicated?: (id: Id) => void;
  onDeleted?: () => void;
}) {
  const { s, m } = p;
  const use = materialUsage(s.model, m.id);
  const update = (key: string, value: unknown) =>
    s.run('material.update', { materialId: m.id, [key]: value });
  const value = m as unknown as Record<string, unknown>;
  const duplicate = () => {
    const r = s.run('material.duplicate', { materialId: m.id });
    const id = r.ok ? r.created[0] : undefined;
    if (id) p.onDuplicated?.(id);
  };
  return (
    <div class="material-detail" data-testid="material-detail">
      <SchemaForm
        fields={LOOK}
        labels={LABELS}
        value={value}
        options={{ hatchId: HATCH_OPTIONS }}
        derived={{ lineColor: materialLines(m), fillColor: materialFill(m) }}
        onChange={update}
      />
      {flag('povrchove-srafy') && <SurfaceHatchField s={s} m={m} />}
      <JoinLevelField s={s} m={m} />
      <SchemaForm fields={PHYSICS} labels={LABELS} value={value} onChange={update} />
      <p class="muted" data-testid="material-usage">
        Použití: {use.elements} prvků, {use.types} skladeb
        {m.source ? ` · z knihovny (${m.source.itemId})` : ''}
      </p>
      <span class="row">
        <button data-testid="material-duplicate" onClick={duplicate}>
          Duplikovat
        </button>
        <Delete key={m.id} s={s} m={m} {...(p.onDeleted ? { onDeleted: p.onDeleted } : {})} />
      </span>
    </div>
  );
}
