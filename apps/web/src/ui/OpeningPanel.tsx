// Panel otvoru (plán stěn Z4): rozměry nového otvoru (nástroj Otvor) a vlastnosti vybraných otvorů.
// Pole vznikají z popisu parametrů příkazu (základ 15b); změna jde přes příkaz jádra (základ 6).
import {
  openingSillHeight,
  openingsTitle,
  openingWarnings,
  type JsonSchema,
  type Opening,
} from '@bim-light/core';
import type { Session } from '../session/session.ts';
import type { OpeningDefaults } from '../session/opening-defaults.ts';
import { SchemaForm } from './SchemaForm.tsx';
import { OpeningDimButton } from './infobox/DimItems.tsx';
import { NewStatusField } from './infobox/NewStatus.tsx';
import { OpeningHost, SlabHoleMethod } from './infobox/SlabOpeningInfo.tsx';
import { WindowInfo } from './infobox/WindowInfo.tsx';
import { ArcSills } from './infobox/ArcSills.tsx';
import { common, MIXED, MixedOption } from './kit/mixed.tsx';

const SIZE = ['width', 'height', 'sill', 'kind', 'depth', 'side'] as const;
const LABELS: Record<string, string> = {
  width: 'Šířka',
  height: 'Výška',
  sill: 'Parapet',
  kind: 'Druh',
  depth: 'Hloubka niky',
  side: 'Strana niky',
  status: 'Stav',
};
const OPTIONS = {
  kind: [
    { value: 'through', label: 'průchozí' },
    { value: 'niche', label: 'nika' },
  ],
  side: [
    { value: 'ref', label: 'referenční líc' },
    { value: 'opp', label: 'protější líc' },
  ],
  status: [
    { value: 'new', label: 'nový' },
    { value: 'existing', label: 'stávající' },
    { value: 'demolished', label: 'bourání' },
  ],
};

/** Podlaha v otvoru až k podlaze (opening.setFloorSplit): A = místnost u referenčního líce. */
const FLOOR_LABELS = [
  ['split', 'rozdělit (do osy stěny)'],
  ['ref', 'celá z místnosti A (ref. líc)'],
  ['opp', 'celá z místnosti B (protější líc)'],
  ['none', 'žádná'],
] as const;

/** Pole z popisu parametrů příkazu; nika bez hloubky a strany se u průchozího otvoru neukazuje. */
function fieldsOf(s: Session, command: string, keys: readonly string[], niche: boolean) {
  const props = s.registry.get(command)?.params.properties ?? {};
  const out: Record<string, JsonSchema> = {};
  for (const k of keys) {
    const f = props[k];
    if (f && (niche || (k !== 'depth' && k !== 'side'))) out[k] = f;
  }
  return out;
}

function NewOpening({ s }: { s: Session }) {
  const d = s.openingDefaults;
  return (
    <section data-testid="new-opening">
      <h2>Nový otvor</h2>
      <OpeningHost s={s} />
      {d.host === 'slab' ? (
        <SlabHoleMethod s={s} />
      ) : (
        <SchemaForm
          fields={fieldsOf(s, 'opening.create', SIZE, d.kind === 'niche')}
          labels={LABELS}
          options={OPTIONS}
          value={d as unknown as Record<string, unknown>}
          onChange={(k, v) => {
            s.openingDefaults = { ...d, [k]: v } as OpeningDefaults;
            s.changed();
          }}
        />
      )}
      <NewStatusField s={s} />
    </section>
  );
}

/** Podlaha v otvoru až k podlaze (opening.setFloorSplit). */
function FloorSplit({ s, ops }: { s: Session; ops: readonly Opening[] }) {
  const first = ops[0];
  if (!first || first.kind !== 'through' || first.sill > 1) return null;
  const ids = ops.map((o) => o.id);
  const split = common(ops, (o) => o.floorSplit ?? 'split');
  return (
    <label>
      Podlaha v otvoru
      <select
        data-testid="opening-floor-split"
        value={split ?? MIXED}
        onChange={(e) => s.run('opening.setFloorSplit', { openingIds: ids, split: e.currentTarget.value })}
      >
        <MixedOption on={split === undefined} />
        {FLOOR_LABELS.map(([v, label]) => (
          <option key={v} value={v}>
            {label}
          </option>
        ))}
      </select>
    </label>
  );
}

/** Ostění v obloukové stěně (základ 23): radiálně, nebo rovnoběžně s osou otvoru (opening.update jambs). */
function ArcJambs({ s, ops }: { s: Session; ops: readonly Opening[] }) {
  const first = ops[0];
  const host = first && s.model.elements[first.hostId];
  if (!first || host?.category !== 'wall' || !('path' in host) || host.path.kind !== 'arc') return null;
  const jambs = common(ops, (o) => o.jambs ?? 'radial');
  return (
    <label>
      Ostění v oblouku
      <select
        data-testid="opening-jambs"
        value={jambs ?? MIXED}
        onChange={(e) =>
          s.run('opening.update', { openingIds: ops.map((o) => o.id), jambs: e.currentTarget.value })
        }
      >
        <MixedOption on={jambs === undefined} />
        <option value="radial">radiálně (kolmo k oblouku)</option>
        <option value="parallel">rovnoběžně s osou otvoru</option>
      </select>
    </label>
  );
}

/** Zobrazení v půdorysu (opening.setPlanDisplay, Archicad): pravidlo / vždy řezem / vždy čárkovaně. */
function PlanDisplay({ s, ops }: { s: Session; ops: readonly Opening[] }) {
  const display = common(ops, (o) => o.planDisplay ?? 'auto');
  if (!ops.length) return null;
  return (
    <label title="Okno nad rovinou řezu s parapetem pod 2 000 mm se automaticky řeže ve středu své výšky">
      Zobrazení v půdorysu
      <select
        data-testid="opening-plan-display"
        value={display ?? MIXED}
        onChange={(e) =>
          s.run('opening.setPlanDisplay', {
            openingIds: ops.map((o) => o.id),
            display: e.currentTarget.value,
          })
        }
      >
        <MixedOption on={display === undefined} />
        <option value="auto">automaticky</option>
        <option value="cut">vždy řezem</option>
        <option value="overhead">nad rovinou (dvojčerchovaně)</option>
      </select>
    </label>
  );
}

/** Hodnoty společné vybraným otvorům; undefined = liší se. */
const sharedValues = (s: Session, ops: readonly Opening[]) => ({
  ...Object.fromEntries(
    [...SIZE, 'status' as const].map((k) => [
      k,
      common(ops, (o) => (o as unknown as Record<string, unknown>)[k]),
    ]),
  ),
  // Hloubku a stranu má jen nika, průchozí otvory ve výběru ji nemění.
  ...Object.fromEntries(
    (['depth', 'side'] as const).map((k) => [
      k,
      common(
        ops.filter((o) => o.kind === 'niche'),
        (o) => o[k],
      ),
    ]),
  ),
  sill: common(ops, (o) => Math.round(openingSillHeight(s.model, o) * 10) / 10),
});

function SelectedOpenings({ s }: { s: Session }) {
  const ops = s.selection.openings.map((id) => s.model.openings[id]).filter((o) => !!o);
  const first = ops[0];
  if (!first) return null;
  const ids = ops.map((o) => o.id);
  const windows = ops.filter((o) => o.fill);
  const windowInfo = windows.length === ops.length ? <WindowInfo s={s} ops={windows} /> : null;
  const warnings = ops.flatMap((o) => openingWarnings(s.model, o));
  return (
    <section data-testid="sel-openings">
      {windowInfo}
      <h2 data-testid="opening-title">
        {windowInfo ? openingsTitle(s.model, ops) : `${openingsTitle(s.model, ops)} (${ops.length})`}
      </h2>
      {windowInfo ? null : (
        <SchemaForm
          fields={fieldsOf(s, 'opening.update', [...SIZE, 'status'], first.kind === 'niche')}
          labels={LABELS}
          options={OPTIONS}
          // Parapet od úrovně podlaží (Rozhodl Code okna 52).
          value={sharedValues(s, ops)}
          onChange={(k, v) => s.run('opening.update', { openingIds: ids, [k]: v })}
        />
      )}
      <FloorSplit s={s} ops={ops} />
      <PlanDisplay s={s} ops={ops} />
      <ArcJambs s={s} ops={ops} />
      <ArcSills s={s} ops={ops} />
      {warnings.map((w) => (
        <p class="warn" key={w}>
          {w}
        </p>
      ))}
      <OpeningDimButton s={s} ids={ids} />
      <button onClick={() => s.run('opening.delete', { openingIds: ids })}>
        Smazat <kbd>Del</kbd>
      </button>
    </section>
  );
}

export function OpeningPanel({ s }: { s: Session }) {
  return (
    <>
      <SelectedOpenings s={s} />
      {s.tool.id === 'opening' && <NewOpening s={s} />}
    </>
  );
}
