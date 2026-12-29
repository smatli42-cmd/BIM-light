// Legenda výkresu podhledů (P6): řádky vznikají z toho, co pohled na strop právě kreslí – použité skladby a druhy čar. Co na
// výkrese není, v legendě není.
import { FIXTURE_KINDS, fixtureKindOf } from '../ceiling-fixture/library.ts';
import { shownFixtures } from '../ceiling-fixture/shown.ts';
import { drawCeilingPlan } from '../ceiling/draw-plan.ts';
import { hatchRole } from '../ceiling/hatch-role.ts';
import { panelSwatch } from '../ceiling/panel-hatch.ts';
import type { CeilingGridKind, CeilingHanger, CeilingPanel, CeilingType } from '../ceiling/types.ts';
import type { FixtureBody } from '../electro/types.ts';
import type { Primitive, Stroke } from '../drawing/primitives.ts';
import type { Model } from '../model/types.ts';
import type { ScheduleDef } from '../schedule/types.ts';
import type { View } from '../view/types.ts';
import { sheetCeilings } from './plan-pairs.ts';

/** Co čára v pohledu na strop znamená; pořadí je pořadí v legendě. */
const LINES: readonly (readonly [role: string, label: string])[] = [
  ['okraj podhledu', 'Změna výšky, viditelná hrana'],
  ['rub kaslíku podhledu', 'Zadní čelo kaslíku'],
  ['LED pásek podhledu', 'LED pásek v kaslíku'],
  ['konec šikmého čela', 'Horní okraj šikmého čela'],
  ['kolejnice záclony', 'Kolejnice záclony'],
  ['záclona v kaslíku', 'Záclona'],
  ['zlom podhledu', 'Zlom šikminy'],
  ['rastr podhledu', 'Spáry kazet a lamel'],
];

export interface CeilingLegendRow {
  readonly label: string;
  /** Čára, nebo šrafa skladby. */
  readonly stroke?: Stroke;
  /** Rámeček s výškou jako v pohledu. */
  readonly tag?: { readonly text: string; readonly stroke: Stroke };
  readonly hatch?: Extract<Primitive, { kind: 'hatch' }>;
  /** Značka zařízení v podhledu. */
  readonly fixture?: { readonly body: FixtureBody; readonly stroke: Stroke };
}

export function ceilingLegendView(m: Model, def: Pick<ScheduleDef, 'filter'>): View | null {
  const v = m.views[def.filter.viewId ?? ''];
  return v?.kind === 'ceiling' ? v : null;
}

const HANGERS: Readonly<Record<CeilingHanger, string>> = {
  direct: 'přímé závěsy',
  nonius: 'noniusové závěsy',
  wire: 'drátové závěsy',
};
const PROFILES: Readonly<Record<CeilingGridKind, string>> = {
  single: 'CD profily',
  double: 'křížový rošt z CD profilů',
  timber: 'dřevěné latě',
  span: 'samonosné profily',
  tee: 'rošt T24',
};

type Panel<K> = Extract<CeilingPanel, { kind: K }>;
const dec = (v: number) => String(v).replace('.', ',');
/** Míry prvku a dělení plochy; krátce, řádek legendy se nezalamuje a musí se vejít na A3. */
const PANELS: { readonly [K in CeilingPanel['kind']]: (p: Panel<K>, thickness: string) => string } = {
  tile: (p, t) => `${p.width} × ${p.length} × ${t} mm`,
  slat: (p, t) => `${p.width} × ${t} mm, mezera ${p.gap} mm, textilie`,
  perforated: (p, t) => `${t} mm, díry ${p.hole} po ${p.pitch} mm, textilie`,
};

/** Skladba slovy: desky, rošt s roztečí a závěsy. */
function typeLabel({ mark, layers, panel, grid }: CeilingType): string {
  const boards = layers.map((l, i) => {
    const t = dec(l.thickness);
    return `${l.name} ${panel && !i ? PANELS[panel.kind](panel as never, t) : `${t} mm`}`;
  });
  // Rošt kazet má rozteč podle kazety, ta už v řádku je.
  const spacing = panel?.kind === 'tile' ? '' : ` po ${grid.spacing} mm`;
  return `${mark}  ${[...boards, `${PROFILES[grid.kind]}${spacing}`, HANGERS[grid.hanger]].join(', ')}`;
}

/** Rámeček s výškou: vzorem je první, který v pohledu je. */
function tagRow(all: readonly Primitive[]): CeilingLegendRow[] {
  const own = all.filter((p) => p.source.role === 'výška podhledu');
  const text = own.find((p) => p.kind === 'text' && /^[+±−-]/.test(p.text));
  const line = own.find((p) => p.kind === 'line');
  return text?.kind === 'text' && line?.kind === 'line'
    ? [{ label: 'Skladba a výška spodního líce', tag: { text: text.text, stroke: line.stroke } }]
    : [];
}

/** Zařízení, která pohled kreslí, po typech v pořadí nabídky. */
function fixtureRows(m: Model, view: View): CeilingLegendRow[] {
  const out = new Map<string, CeilingLegendRow & { readonly order: number }>();
  for (const { x, g } of shownFixtures(m, view)) {
    const stroke = g.item('ceiling.fixture')?.stroke;
    if (!stroke || x.el.storeyId !== view.storeyId || out.has(x.type.id)) continue;
    const kind = fixtureKindOf(x.type);
    const order = kind ? FIXTURE_KINDS.indexOf(kind) : FIXTURE_KINDS.length;
    out.set(x.type.id, { label: x.type.name, fixture: { body: x.body, stroke }, order });
  }
  return [...out.values()].sort((a, b) => a.order - b.order).map(({ order: _, ...r }) => r);
}

type HatchPart = Extract<Primitive, { kind: 'hatch' }>;
/** Vzorek kazet, lamel a děrování v měřítku papíru, čarou jako v pohledu. */
function swatchOf(p: CeilingPanel, drawn?: HatchPart, line?: Stroke): HatchPart | undefined {
  const [pen, lineColor] = [drawn?.pen ?? line?.pen, drawn?.lineColor ?? line?.color];
  if (pen === undefined || lineColor === undefined) return undefined;
  const base = { polygon: [], fillColor: null, origin: { x: 0, y: 0 }, source: { role: 'vzorek' } };
  return { kind: 'hatch', ...base, hatch: panelSwatch(p), pen, lineColor };
}

export function ceilingLegend(m: Model, view: View): CeilingLegendRow[] {
  const { under, over } = drawCeilingPlan(m, view);
  const all = [...under, ...over];
  const types = new Map<string, CeilingType>();
  for (const s of sheetCeilings(m, view.storeyId))
    for (const l of s.levels) if (l.plan.length) types.set(l.type.id, l.type);
  const hatches = new Map(all.flatMap((p) => (p.kind === 'hatch' ? [[p.source.role, p] as const] : [])));
  const strokes = new Map<string, Stroke>();
  for (const p of all)
    if (p.kind === 'line' && !strokes.has(p.source.role)) strokes.set(p.source.role, p.stroke);
  return [
    ...[...types.values()]
      .sort((a, b) => a.mark.localeCompare(b.mark, 'cs', { numeric: true }))
      .map((t): CeilingLegendRow => {
        const own = hatches.get(hatchRole(t.mark));
        const hatch = t.panel ? swatchOf(t.panel, own, strokes.get('rastr podhledu')) : own;
        return { label: typeLabel(t), ...(hatch && { hatch }) };
      }),
    ...tagRow(all),
    ...LINES.flatMap(([role, label]): CeilingLegendRow[] => {
      const stroke = strokes.get(role);
      return stroke ? [{ label, stroke }] : [];
    }),
    ...fixtureRows(m, view),
  ];
}
