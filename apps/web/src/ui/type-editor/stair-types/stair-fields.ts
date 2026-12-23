// Schodiště: číselná pole, souhrny sekcí a věty pod náhledem (docs/maketa-editor-typu-ostatni.md 2.6).
import {
  hasAssembly,
  isBearing,
  typeParts,
  type Model,
  type StairEnd,
  type StairPart,
  type StairType,
} from '@bim-light/core';
import type { FieldHint } from '../../field-picture/active-field.ts';
import { mm } from '../../field-picture/drawing.ts';
import { comma1 } from '../../beam-picture/index.ts';
import { firstPart, VIEW_CUT } from '../../stair-picture/index.ts';
import { shortMaterial } from '../layer-types/summary.ts';
import type { FieldDef } from '../shell/kind.ts';
import { partRows, setField, structureOf, type PartRow } from './part-rows.ts';

export const fieldId = (row: Pick<PartRow, 'id'>, field: string): string => `stair-part-${row.id}-${field}`;

/** Popisek, klíč a pohled číselných polí pod dílem; tloušťka je přímo v řádku. */
const FIELDS: readonly (readonly [field: string, label: string, k: string, v: string, unit?: 'ks'])[] = [
  ['nosing', 'Přesah vpřed', 'nose', 'st'],
  ['sideOffset', 'Od okraje ramene', '', 'd3'],
  ['count', 'Počet', '', 'd3', 'ks'],
  ['offset', 'Od okraje', '', 'd3'],
  ['depth', 'Výška', 'sh', 're'],
  ['above', 'Nad hranami', 'sh', 're'],
  ['extend', 'Přesah nahoře', 'ext', 're'],
];

/** Počet má jen schodnice pod stupni, výšku nad hranami jen boční. */
export const applies = (p: StairPart, field: string): boolean =>
  p.kind !== 'stringer' ||
  (field === 'count' ? p.position === 'under' : field !== 'above' || p.position === 'side');

const VIEW_OF: Readonly<Record<PartRow['kind'], string>> = {
  ...{ body: 're', stringer: 're', member: 're' },
  ...{ tread: 'st', riser: 'st', landing: 'd3' },
};
export const rowView = (r: PartRow | null): string => (r ? VIEW_OF[r.kind] : 're');

function partDefs(t: StairType): FieldDef[] {
  const rows = partRows(t);
  // Tloušťky první: kóta dílu v náhledu patří řádku.
  const thick = rows.flatMap((r): FieldDef[] => {
    if (!r.field) return [];
    const field = r.field;
    const cmd = setField(t, r, field, 0);
    if (!cmd) return [];
    return [
      {
        ...{ id: fieldId(r, 'thickness'), k: r.k, v: rowView(r), value: r.thickness, command: cmd[0] },
        label: r.kind === 'member' ? 'Průměr' : 'Tloušťka',
        params: (v) => setField(t, r, field, v)?.[1] ?? {},
      },
    ];
  });
  const more = rows.flatMap((r) =>
    FIELDS.flatMap(([field, label, k, v, unit]): FieldDef[] => {
      // Typ bez skladby umí jen jednu nebo dvě schodnice – volí se přepínačem.
      if (field === 'count' && !hasAssembly(t)) return [];
      const value = (r.part as Record<string, unknown> | null)?.[field];
      const cmd = setField(t, r, field, 0);
      if (typeof value !== 'number' || !cmd || !r.part || !applies(r.part, field)) return [];
      return [
        {
          ...{ id: fieldId(r, field), label, k: `${k} ${r.k}`.trim(), v, value, command: cmd[0] },
          ...(unit ? { unit } : {}),
          params: (x) => setField(t, r, field, x)?.[1] ?? {},
        },
      ];
    }),
  );
  return [...thick, ...more];
}

/** Uložení nosného dílu: hloubka pod podlahou a délka. */
function endDefs(t: StairType): FieldDef[] {
  if (!t.assembly) return [];
  return typeParts(t).flatMap((p) =>
    (['foot', 'head'] as const).flatMap((side): FieldDef[] => {
      const end = endOf(p, side);
      if (!end) return [];
      const def = (field: 'depth' | 'length', label: string): FieldDef => ({
        ...{ id: `stair-end-${p.id}-${side}-${field}`, label, k: side, v: 're', value: end[field] },
        command: 'stairType.setPart',
        params: (v) => ({ typeId: t.id, part: p.id, [side]: { [field]: v } }),
      });
      return [...(end.auto ? [] : [def('depth', 'Hloubka')]), def('length', 'Délka uložení')];
    }),
  );
}

export const endOf = (p: StairPart, side: 'foot' | 'head'): StairEnd | null =>
  side in p ? ((p as unknown as Record<string, StairEnd>)[side] ?? null) : null;

export function stairDefs(m: Model, id: string): FieldDef[] {
  const t = m.stairTypes[id];
  if (!t) return [];
  const def = (
    ...[name, label, k, v, value, patch, unit]: [
      string,
      string,
      string,
      string,
      number,
      (v: number) => object,
      '°'?,
    ]
  ): FieldDef => ({
    ...{ id: `stair-type-${name}`, label, k, v, value, command: 'stairType.update' },
    ...(unit ? { unit } : {}),
    params: (x) => ({ typeId: id, ...patch(x) }),
  });
  return [
    ...partDefs(t),
    ...endDefs(t),
    def('riser-max', 'Výška nejvýš', 'rise', 'st', t.riserMax, (v) => ({ riserMax: v })),
    def('tread-min', 'Šířka nejméně', 'go', 'st', t.treadMin, (v) => ({ treadMin: v })),
    ...(t.plan.cutAbove === null
      ? []
      : [def('cut', 'Výška řezu', 'pcutz', 'pl', t.plan.cutAbove, (v) => ({ plan: { cutAbove: v } }))]),
    def('angle', 'Úhel čáry', 'pang', 'pl', t.plan.cutAngle, (v) => ({ plan: { cutAngle: v } }), '°'),
  ];
}

const SHOW_SHORT = {
  both: 'obě části',
  below: 'jen pod řezem',
  above: 'jen nad řezem',
  all: 'bez řezu',
} as const;
export const CUT_NAMES = { default: 'jedna', double: 'dvojitá', single: 'rovná', none: 'bez' } as const;
export const END_NAMES = { horizontal: 'vodorovně', vertical: 'svisle', notch: 'ozub' } as const;

const material = (m: Model, id: string | null): string =>
  id ? ` ${shortMaterial(m.materials[id]?.name ?? '')}`.trimEnd() : '';

/** Nosný díl: „deska 150“, „schodnice 60 × 300“, „vřeteno Ø160“. */
function bearingSum(t: StairType): string {
  const parts = typeParts(t);
  const [body, stringer, member] = [
    firstPart(parts, 'body')?.p,
    firstPart(parts, 'stringer')?.p,
    firstPart(parts, 'member')?.p,
  ];
  if (body) return `deska ${comma1(body.thickness)}`;
  if (stringer) return `schodnice ${comma1(stringer.width)} × ${comma1(stringer.depth)}`;
  if (member) return `vřeteno Ø${comma1(member.diameter)}`;
  return 'stupně ze zdi';
}

function partsSum(m: Model, t: StairType): string {
  const parts = typeParts(t);
  const [tread, riser] = [firstPart(parts, 'tread')?.p, firstPart(parts, 'riser')?.p];
  if (!tread) return bearingSum(t);
  const body = !!firstPart(parts, 'body');
  const what = `${body ? 'obklad' : 'stupně'}${material(m, tread.materialId)} ${comma1(tread.thickness)}`;
  return `${bearingSum(t)} · ${what}${body && riser ? ` a ${comma1(riser.thickness)}` : ''}`;
}

function endsSum(t: StairType): string {
  if (!t.assembly) return 'podle nosné konstrukce';
  const p = typeParts(t).find(isBearing);
  if (!p) return 'nemá nosný díl';
  const [foot, head] = [endOf(p, 'foot'), endOf(p, 'head')];
  return [foot && `dole ${END_NAMES[foot.shape]}`, head && `nahoře ${END_NAMES[head.shape]}`]
    .filter(Boolean)
    .join(' · ');
}

export function stairSums(m: Model, t: StairType) {
  const { plan } = t;
  const cut =
    plan.show === 'all' ? '' : ` · řez ${plan.cutAbove === null ? 'jako pohled' : mm(plan.cutAbove)}`;
  const line = plan.cutLine === 'none' ? 'bez čáry řezu' : `${CUT_NAMES[plan.cutLine]} čára`;
  return {
    parts: partsSum(m, t),
    ends: endsSum(t),
    rules: `výška do ${comma1(t.riserMax)} · šířka od ${comma1(t.treadMin)}`,
    plan: `${SHOW_SHORT[plan.show]}${cut}${plan.show === 'all' ? '' : ` · ${line}`}`,
    props: `${t.mark} · IfcStairType`,
  };
}

const count = (n: number): string => `${n} ${n === 1 ? 'díl' : n < 5 ? 'díly' : 'dílů'}`;

/** Krátce i do řádku seznamu: železobeton = ŽB. */
const brief = (m: Model, id: string | null): string =>
  material(m, id)
    .trim()
    .replace(/^železobeton.*/, 'ŽB');

/** Řádek seznamu: „ŽB 150 · 3 díly“, „2 schodnice pod stupni“, „stupně ze zdi“. */
export function stairRow(m: Model, t: StairType): string {
  const parts = typeParts(t);
  const stringers = parts.filter((p) => p.kind === 'stringer');
  const first = stringers[0];
  if (structureOf(t) === '') return `${bearingSum(t)} · ${count(parts.length)}`;
  const body = firstPart(parts, 'body')?.p;
  if (body) {
    const name = brief(m, body.materialId ?? t.materialId) || 'deska';
    return `${name} ${comma1(body.thickness)} · ${count(parts.length)}`;
  }
  if (first?.position === 'under') {
    const n = stringers.reduce((a, p) => a + p.count, 0);
    return `${n} ${n === 1 ? 'schodnice' : n < 5 ? 'schodnice' : 'schodnic'} pod stupni`;
  }
  if (first)
    return `${brief(m, first.materialId ?? t.materialId) || 'schodnice'} ${comma1(first.width)} · ${count(parts.length)}`;
  return 'stupně ze zdi';
}

const PART_HELP: Readonly<Record<PartRow['kind'], FieldHint>> = {
  body: ['Tloušťka desky', 'měří se kolmo k ramenu v nejužším místě.'],
  stringer: ['Schodnice', 'nosník, který nese stupně; tloušťka je vidět ve 3D.'],
  tread: ['Stupnice', 'vodorovná deska, na kterou se šlape.'],
  riser: ['Podstupnice', 'svislá deska mezi stupni.'],
  member: ['Vřeteno', 'svislá trubka uprostřed, která nese klínové stupně.'],
  landing: ['Podesta', 'deska mezi rameny; ve vzorku s jedním ramenem není vidět.'],
};

const HELP: Readonly<Record<string, FieldHint>> = {
  sh: ['Výška schodnice', 'kolmo k ramenu; u boční i o kolik je nad hranami stupňů.'],
  nose: ['Přesah stupnice', 'o kolik přesahuje podstupnici pod sebou.'],
  under: ['Spodek', 'rovný podél ramene, zubatý, nebo plný až k podlaze.'],
  ext: ['Přesah nahoře', 'o kolik vřeteno přečnívá nad poslední stupeň.'],
  kind: ['Nosná konstrukce', 'vymění jen nosné díly, stupnice a podstupnice zůstanou.'],
  foot: ['Uložení dole', 'na nosnou desku pod podlahou; výška podle skladby podlahy.'],
  head: ['Uložení nahoře', 'opření o stropní desku pod podlahou.'],
  rise: ['Výška stupně', 'nejvyšší dovolená; skutečná vyjde z výšky podlaží.'],
  pbelow: ['Pod řezem', 'stupně kreslené plnou čarou.'],
  pabove: ['Nad řezem', 'stupně nad rovinou řezu, čárkovaně.'],
  pcutz: ['Rovina řezu', 'výška nad podlahou, ve které se schodiště v půdorysu přeruší.'],
  pcut: ['Čára řezu', 'značka přerušení ramene.'],
  pang: ['Úhel čáry řezu', 'odklon od kolmice k rameni.'],
  walk: ['Výstupní čára', 'od prvního stupně k poslednímu, šipka ukazuje nahoru.'],
};

export const stepLength = (t: StairType): number => 2 * t.riserMax + t.treadMin;

export function stairHelp(m: Model, id: string): Readonly<Record<string, FieldHint>> {
  const t = m.stairTypes[id];
  if (!t) return HELP;
  const go: FieldHint = [
    'Šířka stupně',
    `nejmenší dovolená; hlídá se i 2 × výška + šířka = ${comma1(stepLength(t))}.`,
  ];
  return { ...HELP, go, ...Object.fromEntries(partRows(t).map((r) => [r.k, PART_HELP[r.kind]])) };
}

export { VIEW_CUT };
