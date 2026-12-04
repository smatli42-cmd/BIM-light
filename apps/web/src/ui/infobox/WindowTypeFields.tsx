// Info box – záložka Typ okna / dveří (Ardit „Typ okna (IfcWindowType)“, katalog okna-dveře 22): pole se
// generují z popisu parametrů příkazu windowType.update (základ 15b), každá změna = jeden příkaz (Undo).
import {
  HANDLE_NAMES,
  LOCK_NAMES,
  ROSETTE_NAMES,
  describeGrid,
  EMPTY_PROPS,
  windowInstancesOf,
  type JsonSchema,
  type WindowType,
} from '@bim-light/core';
import { selectIds } from '../../session/groups.ts';
import type { Session } from '../../session/session.ts';
import { openWindowEditor } from '../../session/window-state.ts';
import { SchemaForm } from '../SchemaForm.tsx';

export const WINDOW_LABELS: Record<string, string> = {
  name: 'Název typu',
  mark: 'Značka',
  width: 'Šířka otvoru',
  height: 'Výška otvoru',
  joint: 'Připojovací spára',
  sill: 'Výchozí parapet',
  kind: 'Druh',
  rise: 'Vzepětí',
  high: 'Vyšší strana',
  depth: 'Hloubka',
  color: 'Barva rámu',
  materialName: 'Materiál rámu',
  sash: 'Šířka křídla',
  ref: 'Osazení od',
  offset: 'Odsazení',
  left: 'vlevo',
  right: 'vpravo',
  top: 'nahoře',
  on: 'Zapnuto',
  overhang: 'Přesah přes líc',
  thickness: 'Tloušťka',
  leaf: 'Tloušťka křídla',
  threshold: 'Výška prahu',
  railing: 'Zábradlí – výška',
  handle: 'Klika / madlo',
  rosette: 'Rozeta / štít',
  lock: 'Zámek',
  hinges: 'Počet závěsů',
  handleHeight: 'Výška kliky (0 = střed)',
  closer: 'Samozavírač',
  ventilation: 'Mikroventilace',
  childLock: 'Dětská pojistka',
  product: 'Výrobek kování',
};

const opts = (pairs: [string, string][]) => pairs.map(([value, label]) => ({ value, label }));
const SHAPE_KINDS = opts([
  ['rect', 'rovná'],
  ['arch', 'půlkruh'],
  ['segment', 'segment'],
  ['slope', 'šikmá'],
  ['round', 'kruh'],
]);
const REVEAL_KINDS = opts([
  ['straight', 'rovné'],
  ['rebate', 'zalomené (polodrážka)'],
  ['splay', 'šikmé'],
]);

const named = (m: Readonly<Record<string, string>>) =>
  Object.entries(m).map(([value, label]) => ({ value, label }));

const OPTIONS = {
  handle: named(HANDLE_NAMES),
  rosette: named(ROSETTE_NAMES),
  lock: named(LOCK_NAMES),
  high: [
    { value: 'left', label: 'vlevo' },
    { value: 'right', label: 'vpravo' },
  ],
  ref: [
    { value: 'center', label: 'středu stěny' },
    { value: 'exterior', label: 'vnějšího líce' },
    { value: 'core', label: 'líce jádra' },
    { value: 'interior', label: 'vnitřního líce' },
  ],
};

const PROP_LABELS: Record<string, string> = {
  reference: 'Reference (Pset)',
  product: 'Výrobek',
  lintel: 'Překlad',
  glazing: 'Zasklení',
  thermal: 'Uw (ThermalTransmittance)',
  fire: 'Požární odolnost',
  security: 'Bezpečnostní třída',
  acoustic: 'Akustická třída',
  note: 'Poznámka',
};

type Obj = Record<string, unknown>;

/** Část schématu windowType.update (vnořený objekt, nebo vybraná pole nejvyšší úrovně). */
function part(s: Session, path: string[], keys?: string[]): Record<string, JsonSchema> {
  let sch: JsonSchema | undefined = s.registry.get('windowType.update')?.params;
  for (const k of path) sch = sch?.properties?.[k];
  const props = sch?.properties ?? {};
  return Object.fromEntries(Object.entries(props).filter(([k]) => !keys || keys.includes(k)));
}

/** Vnořený patch { a: { b: { k: v } } }. */
const nest = (path: string[], k: string, v: unknown): Obj =>
  path.reduceRight<Obj>((acc, key) => ({ [key]: acc }), { [k]: v });

function Group({
  s,
  t,
  title,
  path,
  value,
  keys,
}: {
  s: Session;
  t: WindowType;
  title: string;
  path: string[];
  value: Obj;
  keys?: string[];
}) {
  const run = (k: string, v: unknown) =>
    s.run('windowType.update', {
      typeId: t.id,
      ...(path[0] === 'shape' ? { shape: { ...t.shape, [k]: v } } : nest(path, k, v)),
    });
  return (
    <details open={path.length === 0 || path[0] === 'frame'}>
      <summary>{title}</summary>
      <SchemaForm
        fields={part(s, path, keys)}
        labels={WINDOW_LABELS}
        options={{ ...OPTIONS, kind: path[0] === 'shape' ? SHAPE_KINDS : REVEAL_KINDS }}
        value={value}
        onChange={run}
      />
    </details>
  );
}

function Props({ s, t }: { s: Session; t: WindowType }) {
  return (
    <details>
      <summary>Vlastnosti ({t.kind === 'door' ? 'Pset_DoorCommon' : 'Pset_WindowCommon'})</summary>
      {Object.keys(EMPTY_PROPS).map((k) => (
        <label key={k}>
          {PROP_LABELS[k] ?? k}
          <input
            data-testid={`window-prop-${k}`}
            value={t.props[k as keyof WindowType['props']]}
            onChange={(e) =>
              s.run('windowType.update', { typeId: t.id, props: { [k]: e.currentTarget.value } })
            }
          />
        </label>
      ))}
    </details>
  );
}

/** Skupiny polí typu: název, cesta ve windowType.update, vybraná pole, jen pro druh. */
const GROUPS: readonly [string, string[], string[] | null, 'window' | 'door' | null][] = [
  ['Tvar horní hrany', ['shape'], null, null],
  ['Rám a křídlo', ['frame'], null, null],
  ['Osazení v tloušťce stěny', ['placement'], null, null],
  ['Ostění vně', ['reveals', 'exterior'], null, null],
  ['Ostění uvnitř', ['reveals', 'interior'], null, null],
  ['Parapet vnitřní', ['sills', 'inner'], null, 'window'],
  ['Parapet vnější', ['sills', 'outer'], null, 'window'],
  ['Zábradlí', [], ['railing'], 'window'],
  ['Křídlo a práh', ['door'], null, 'door'],
  ['Kování', ['hardware'], null, null],
];

const at = (t: WindowType, path: string[]): Obj =>
  path.reduce<Obj>((o, k) => (o[k] ?? {}) as Obj, t as unknown as Obj);

function TypeButtons({ s, t }: { s: Session; t: WindowType }) {
  const n = windowInstancesOf(s.model, t.id);
  const pick = () => {
    selectIds(
      s,
      n.map((o) => o.id),
    );
    s.changed();
  };
  return (
    <>
      <p>
        {t.kind === 'door' ? 'IfcDoorType' : 'IfcWindowType'} · instance v modelu: <strong>{n.length}</strong>
      </p>
      <div class="row-buttons">
        <button
          data-testid="window-type-duplicate"
          onClick={() => s.run('windowType.duplicate', { typeId: t.id })}
        >
          Duplikovat
        </button>
        <button onClick={pick}>Vybrat instance</button>
        <button disabled={n.length > 0} onClick={() => s.run('windowType.delete', { typeId: t.id })}>
          Smazat typ
        </button>
      </div>
    </>
  );
}

export function WindowTypeFields({ s, t }: { s: Session; t: WindowType }) {
  return (
    <div data-testid="window-type-fields">
      <TypeButtons s={s} t={t} />
      <Group
        s={s}
        t={t}
        title="Typ a rozměry"
        path={[]}
        value={t as unknown as Obj}
        keys={['name', 'mark', 'width', 'height', 'joint', 'sill']}
      />
      <details open>
        <summary>Členění a otevírání</summary>
        <p data-testid="window-grid-text">{describeGrid(t.grid)}</p>
        <button data-testid="window-edit" onClick={() => openWindowEditor(s, t.id)}>
          Upravit graficky…
        </button>
      </details>
      {GROUPS.filter((g) => !g[3] || g[3] === t.kind).map(([title, path, keys]) => (
        <Group
          key={title}
          s={s}
          t={t}
          title={title}
          path={path}
          value={at(t, path)}
          {...(keys ? { keys } : {})}
        />
      ))}
      <Props s={s} t={t} />
    </div>
  );
}
