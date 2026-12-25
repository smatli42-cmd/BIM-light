// Samostatný čalouněný panel (STAV-nabytek-atyp / panel 1): nosná deska, pěna a potah jako kus, který se přidělá na
// kterýkoli dílec, stěnu nebo mezi skříně. Tvar dají vzory čalounění z knihovny dílů – tatáž šest předloh jako
// čalounění dílce skříně, jen s vlastní šířkou, výškou a celkovou tloušťkou.
import { customItemTemplate } from '../../item-template/adapter.ts';
import type { CustomTemplate } from '../../item-template/custom-types.ts';
import { UPHOLSTERY_LIBRARY } from '../../item-template/example-upholstery.ts';
import { gridShape, MAX_FIELDS, oneField } from '../panel-grid.ts';
import type { ItemParams } from '../types.ts';
import type { ItemTemplate, ParamSpec } from './spec.ts';

/** Volba vzoru → klíč předlohy v knihovně čalounění. */
const PATTERNS = {
  plain: 'upholstery-plain',
  channelsV: 'upholstery-channels-v',
  channelsH: 'upholstery-channels-h',
  squares: 'upholstery-squares',
  diamonds: 'upholstery-diamonds',
  piped: 'upholstery-piped',
} as const;

const mm = (key: string, label: string, value: number, min: number, max: number): ParamSpec => ({
  ...{ key, label, default: value, min, max },
});

const PARAMS: readonly ParamSpec[] = [
  // Míry jednoho pole; bez řady a mřížky míry celého panelu.
  mm('width', 'Šířka', 400, 60, 4000),
  mm('height', 'Výška', 400, 60, 3000),
  mm('thickness', 'Tloušťka celkem', 60, 12, 180),
  mm('board', 'Nosná deska', 18, 0, 30),
  mm('corner', 'Zaoblení rohů', 20, 0, 1000),
  mm('edge', 'Zaoblení hran', 15, 3, 60),
  { key: 'pattern', label: 'Vzor', default: 'plain', options: Object.keys(PATTERNS) },
  mm('pitch', 'Rozteč prošití', 150, 100, 400),
  mm('seam', 'Hloubka prošití', 15, 3, 60),
  mm('button', 'Průměr knoflíku', 24, 12, 40),
  mm('piping', 'Průměr lemu', 5, 3, 12),
  { key: 'cols', label: 'Polí vedle sebe', default: 1, min: 1, max: 40, unit: 'ks' },
  { key: 'rows', label: 'Polí nad sebou', default: 1, min: 1, max: 40, unit: 'ks' },
  mm('gap', 'Mezera mezi poli', 0, 0, 1000),
  { key: 'joined', label: 'Společná deska pod poli', default: false },
];

const num = (p: ItemParams, key: string) => Number(p[key]);

function sourceOf(p: ItemParams): ItemTemplate {
  const key = PATTERNS[p['pattern'] as keyof typeof PATTERNS] ?? PATTERNS.plain;
  return customItemTemplate(DEFS[key] as CustomTemplate);
}

const DEFS: Readonly<Record<string, CustomTemplate>> = Object.fromEntries(
  Object.entries(UPHOLSTERY_LIBRARY).map(([id, d]) => [id, { ...d, id, version: 1 } as CustomTemplate]),
);

const limit = (key: string, v: number) => {
  const s = PARAMS.find((x) => x.key === key);
  return Math.min(s?.max ?? v, Math.max(s?.min ?? v, v));
};

/** Míry panelu jako míry předlohy; co vzor nezná, vynechá. */
function inner(t: ItemTemplate, p: ItemParams): ItemParams {
  const all: ItemParams = {
    šířka: num(p, 'width'),
    výška: num(p, 'height'),
    pěna: num(p, 'thickness') - num(p, 'board'),
    podklad: num(p, 'board'),
    zaoblení: num(p, 'edge'),
    rohy: num(p, 'corner'),
    rozteč: num(p, 'pitch'),
    rozteč_v: num(p, 'pitch'),
    prošití: num(p, 'seam'),
    knoflík: num(p, 'button'),
    lem: num(p, 'piping'),
  };
  return Object.fromEntries(t.params.map((s) => [s.key, all[s.key] ?? s.default]));
}

function check(p: ItemParams): string | null {
  const foam = num(p, 'thickness') - num(p, 'board');
  if (foam < 10)
    return `Čalouněný panel: na pěnu zbývá ${foam} mm – zvětši tloušťku, nebo ztenči desku (pěna aspoň 10 mm)`;
  if (foam > 150) return `Čalouněný panel: pěna ${foam} mm – nejvýš 150 mm`;
  const fields = num(p, 'cols') * num(p, 'rows');
  if (fields > MAX_FIELDS) return `Čalouněný panel: ${fields} polí je moc (nejvýš ${MAX_FIELDS})`;
  const t = sourceOf(p);
  return t.check(inner(t, p));
}

/** Víc polí na jedné desce: pole jsou bez desky, ta je pod nimi jedna. */
export const onOneBoard = (p: ItemParams) =>
  p['joined'] === true && num(p, 'board') > 0 && num(p, 'cols') * num(p, 'rows') > 1;

/** Jedno pole panelu, jak se vyrobí (pro výpis). */
export const cushionField = (p: ItemParams): ItemParams =>
  onOneBoard(p)
    ? { ...oneField(p), board: 0, thickness: num(p, 'thickness') - num(p, 'board') }
    : oneField(p);

/** Šířka nebo výška jednoho pole, když celý panel má mít `total`. */
const fieldOf = (p: ItemParams, key: 'width' | 'height', total: number) => {
  const n = num(p, key === 'width' ? 'cols' : 'rows');
  return limit(key, Math.floor(((total - (n - 1) * num(p, 'gap')) / n) * 10 + 1e-6) / 10);
};

export const CUSHION_PANEL: ItemTemplate = {
  id: 'cushionPanel',
  name: 'Čalouněný panel',
  markPrefix: 'CP',
  function: 'furniture',
  ifcPredefined: 'NOTDEFINED',
  params: PARAMS,
  roles: [
    { key: 'fabric', label: 'potah', material: 'fabric' },
    { key: 'foam', label: 'pěna', material: 'foam-pu' },
    { key: 'board', label: 'nosná deska', material: 'plywood' },
    { key: 'button', label: 'knoflíky', material: 'fabric' },
    { key: 'cord', label: 'lem', material: 'fabric' },
  ],
  panel: {
    grid: true,
    takes: { width: 'width', height: 'height', depth: 'thickness' },
    fit: (p, want) => ({
      ...p,
      ...(want.width !== undefined && { width: fieldOf(p, 'width', want.width) }),
      ...(want.height !== undefined && { height: fieldOf(p, 'height', want.height) }),
      ...(want.depth !== undefined && { thickness: limit('thickness', want.depth) }),
    }),
  },
  check,
  build(p) {
    const t = sourceOf(p);
    const one = t.build(inner(t, cushionField(p)));
    const grid = { cols: num(p, 'cols'), rows: num(p, 'rows'), gap: num(p, 'gap') };
    return gridShape(one, grid, onOneBoard(p) ? { t: num(p, 'board'), r: num(p, 'corner') } : undefined);
  },
};
