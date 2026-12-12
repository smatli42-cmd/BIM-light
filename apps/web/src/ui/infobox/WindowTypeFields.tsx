// Info box – záložka Typ okna / dveří (Ardit „Typ okna (IfcWindowType)“, katalog okna-dveře 22): pole se
// generují z popisu parametrů příkazu windowType.update (základ 15b), každá změna = jeden příkaz (Undo).
import {
  DEFAULT_INSULATION_OVERLAP,
  DEFAULT_LINTEL,
  describeGrid,
  EMPTY_PROPS,
  liningOf,
  sillSideOf,
  windowTypeInstanceIds,
  type JsonSchema,
  type WindowType,
} from '@bim-light/core';
import { selectIds } from '../../session/groups.ts';
import type { Session } from '../../session/session.ts';
import { openWindowEditor } from '../../session/window-state.ts';
import { SchemaForm } from '../SchemaForm.tsx';

import {
  LINTEL_LABELS,
  OPTIONS,
  FRAME_LABELS,
  PROP_LABELS,
  ROOF_LABELS,
  REVEAL_KINDS,
  REVEAL_LABELS,
  SHAPE_KINDS,
  WINDOW_LABELS,
} from './window-type-labels.ts';
import { MaterialPicker } from '../materials/MaterialPicker.tsx';
import { Sizes } from '../window-editor/PanelProps.tsx';

export { WINDOW_LABELS } from './window-type-labels.ts';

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

/** Materiál překladu nebo vnitřního obložení střešního okna z knihovny materiálů. */
const materialField = (s: Session, lining: boolean, v: unknown, set: (x: unknown) => void) => (
  <MaterialPicker
    s={s}
    testid={lining ? 'field-lining-materialId' : 'field-materialId'}
    label={lining ? 'materiál obložení' : 'materiál překladu'}
    value={String(v ?? '')}
    empty={lining ? 'Sádrokarton (výchozí)' : 'Železobeton (výchozí)'}
    onPick={set}
  />
);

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
  const lintel = path[0] === 'lintel';
  const lining = path[1] === 'lining';
  const material = (v: unknown, set: (x: unknown) => void) => materialField(s, lining, v, set);
  const run = (k: string, v: unknown) =>
    s.run('windowType.update', {
      typeId: t.id,
      ...(path[0] === 'shape' ? { shape: { ...t.shape, [k]: v } } : nest(path, k, v)),
    });
  return (
    <details open={path.length === 0 || path[0] === 'frame' || path[0] === 'roof'}>
      <summary>{title}</summary>
      <SchemaForm
        fields={part(s, path, keys)}
        labels={{
          ...WINDOW_LABELS,
          ...(lintel ? LINTEL_LABELS : {}),
          ...(path[0] === 'reveals' ? REVEAL_LABELS : {}),
          ...(path[0] === 'frame' ? FRAME_LABELS : {}),
          ...(path[0] === 'roof' ? ROOF_LABELS : {}),
        }}
        options={{
          ...OPTIONS,
          kind: path[0] === 'shape' ? SHAPE_KINDS : REVEAL_KINDS,
        }}
        {...(lintel || lining ? { custom: { materialId: material } } : {})}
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

const ROOF_KEYS = [
  'mount',
  'seat',
  'flashing',
  'flashingWidth',
  'slopeMin',
  'slopeMax',
  'control',
  'code',
  'exit',
];

/**
 * Skupiny polí typu: název, cesta ve windowType.update, vybraná pole, pro koho: okno / dveře, „wall“ = okno
 * a dveře ve stěně, „roof“ = jen střešní okno (Rozhodl Code 49), null = všechny.
 */
const GROUPS: readonly [string, string[], string[] | null, 'window' | 'door' | 'wall' | 'roof' | null][] = [
  ['Tvar horní hrany', ['shape'], null, 'wall'],
  ['Rám a křídlo', ['frame'], null, null],
  ['Střešní okno – montáž', ['roof'], ROOF_KEYS, 'roof'],
  ['Vnitřní obložení', ['roof', 'lining'], null, 'roof'],
  ['Osazení v tloušťce stěny', ['placement'], null, 'wall'],
  ['Ostění vně', ['reveals', 'exterior'], null, 'wall'],
  ['Ostění uvnitř', ['reveals', 'interior'], null, 'wall'],
  ['Parapet vnitřní', ['sills', 'inner'], null, 'window'],
  ['Parapet vnější', ['sills', 'outer'], null, 'window'],
  ['Zateplení a rám', [], ['insulationOverlap', 'frameless'], 'window'],
  ['Zábradlí', [], ['railing'], 'window'],
  ['Křídlo a práh', ['door'], null, 'door'],
  ['Překlad (řez)', ['lintel'], null, 'wall'],
  ['Kování', ['hardware'], null, null],
];

/** Skupina patří typu: střešní okno nemá části okna ve stěně (parapety, osazení, překlad…). */
function shows(g: (typeof GROUPS)[number], t: WindowType): boolean {
  const who = g[3];
  if (who === 'roof') return !!t.roof;
  if (t.roof && (who === 'wall' || who === 'window')) return false;
  return who === null || who === 'wall' || who === t.kind;
}

const at = (t: WindowType, path: string[]): Obj => {
  if (path[0] === 'roof' && path[1] === 'lining') return liningOf(t) as unknown as Obj;
  if (path[0] === 'roof') return { mount: 'standard', ...t.roof } as unknown as Obj;
  if (path[0] === 'lintel') return (t.lintel ?? { ...DEFAULT_LINTEL, on: false }) as unknown as Obj;
  const v = path.reduce<Obj>((o, k) => (o[k] ?? {}) as Obj, t as unknown as Obj);
  // Hodnoty, které v datech chybí, ukázat výchozí (přesah parapetu do stran, přesah zateplení přes rám).
  if (path[0] === 'sills') return { ...v, side: sillSideOf(t, path[1] as 'inner' | 'outer') };
  return path.length ? v : { ...v, insulationOverlap: t.insulationOverlap ?? DEFAULT_INSULATION_OVERLAP };
};

function TypeButtons({ s, t }: { s: Session; t: WindowType }) {
  // I střešní okna (Rozhodl Code 48): počet, Vybrat instance a zákaz smazání platí pro okna ve střeše.
  const n = windowTypeInstanceIds(s.model, t.id);
  const pick = () => {
    selectIds(s, n);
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
        {t.grid.kind === 'split' && <Sizes s={s} t={t} path={[]} split={t.grid} />}
        {/* V editoru typů se Hotovo grafického editoru vrátí zpět do něj. */}
        <button data-testid="window-edit" onClick={() => openWindowEditor(s, t.id, s.typeEditor !== null)}>
          Upravit graficky…
        </button>
      </details>
      {GROUPS.filter((g) => shows(g, t)).map(([title, path, keys]) => (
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
