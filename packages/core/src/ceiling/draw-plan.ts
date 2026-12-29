// Podhled v pohledu na strop (návrh podhledů, kap. 5; Revit Reflected Ceiling Plan): plochy tónované podle výšky, čela plnou
// čarou, rub kaslíku čárkovaně, LED, záclona, rastr kazet a výška v rámečku. Orientace je stejná jako v půdorysu.
import { keyhole, type PlanePolygon } from '../covering/polygon.ts';
import { drawFixtures, fixtureRings } from '../ceiling-fixture/draw-plan.ts';
import { each, group, type SkipLog } from '../draw-guard/skip-log.ts';
import { textWidth } from '../drawing/text-width.ts';
import type { Primitive, Stroke } from '../drawing/primitives.ts';
import type { Vec2 } from '../geometry/index.ts';
import { levelTextSize } from '../level-dim/symbol.ts';
import { elevationText } from '../level-dim/value.ts';
import { mixColor } from '../material/colors.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { MASK_COLOR, SYMBOL_MASK_ROLE } from '../symbol/types.ts';
import type { View } from '../view/types.ts';
import { drawFolds, slopeTags } from './attic-plan.ts';
import { planLines, profiledRuns } from './edge-bodies.ts';
import { offsetChain } from './edge-chain.ts';
import { gridJoints, panelGrid } from './panel-grid.ts';
import { panelHatch } from './panel-hatch.ts';
import { curtainLines } from './plan-parts.ts';
import { tagPlace } from './plan-tags.ts';
import type { ItemKey } from '../style/items/catalog.ts';
import { hatchRole } from './hatch-role.ts';
import { drawLookup } from '../view/draw-lookup.ts';
import { HATCH_ORIGIN } from '../wall/draw-hatch.ts';
import { shownCeilings, type ShownCeiling } from './shown.ts';
import { mergedRegions, type SolvedLevel } from './solve.ts';

/** Podíl barvy v tónu plochy od nejvyšší úrovně k nejnižší (maketa); další úrovně mají poslední tón. */
const TONES = [0.03, 0.11, 0.2, 0.29, 0.38] as const;

const polygonsOf = ({ s }: ShownCeiling, l: SolvedLevel): PlanePolygon[] =>
  mergedRegions(s.regions.filter((r) => r.levelId === l.id)).flatMap((r) => r.polygons);

/** Tón výšky mezi všemi výškami podlaží: nejnižší nejtmavší. */
function toneOf(heights: readonly number[], bottom: number): number {
  const i = heights.findIndex((h) => Math.abs(h - bottom) < 0.5);
  return TONES[Math.min(TONES.length - 1, Math.max(0, i))] as number;
}

/** Sádrokarton má v řezu šrafu s trojúhelníčky; v ploše by vypadala jako beton, proto jsou na výkrese jen tečky. */
const PLAIN: Readonly<Record<Id, Id>> = { 'hatch.sadrokarton': 'hatch.anhydrit' };

/**
 * Šrafa skladby na výkrese (legenda ji vysvětluje); v pohledu bez výkresu není. Děrovaná deska má kroužky vždy, kazety
 * a lamely poznají podle spár, šrafu nemají.
 */
function drawHatches(m: Model, view: View, x: ShownCeiling): Primitive[] {
  const [plain, panel] = [
    view.ceilingSheet && x.g.item('ceiling.hatch')?.stroke,
    x.g.item('ceiling.tiles')?.stroke,
  ];
  return x.s.levels.flatMap((l) => {
    const material = m.materials[l.type.layers[0]?.materialId ?? ''];
    const own = l.type.panel;
    const item = own ? panel : plain;
    const hatch = own
      ? panelHatch(own, view.scale)
      : material && drawLookup(m, view).hatch(PLAIN[material.hatchId] ?? material.hatchId);
    if (!hatch || !item) return [];
    const source = { elementId: x.s.ceiling.id, role: hatchRole(l.type.mark) };
    const slopes = x.s.slopes.filter((p) => p.levelId === l.id).flatMap((p) => p.polygons);
    return [...polygonsOf(x, l), ...slopes].map((p): Primitive => {
      const { pen, color: lineColor } = item;
      return {
        kind: 'hatch',
        polygon: keyhole(p),
        hatch,
        pen,
        lineColor,
        fillColor: null,
        origin: HATCH_ORIGIN,
        source,
      };
    });
  });
}

function drawAreas(x: ShownCeiling, heights: readonly number[]): Primitive[] {
  const source = { elementId: x.s.ceiling.id, role: 'plocha podhledu' };
  const area = x.g.item('ceiling.area')?.stroke.color;
  const tiles = x.g.item('ceiling.tiles')?.stroke;
  const tilted = area && mixColor(area, 255, 1 - TONES[1]);
  const slopes = tilted ? x.s.slopes.flatMap((p) => p.polygons.flatMap((q) => fills(q, tilted, source))) : [];
  const flat = x.s.levels.flatMap((l): Primitive[] => {
    const polygons = polygonsOf(x, l);
    const grid = tiles && panelGrid(x.s, l.id);
    const color = area && mixColor(area, 255, 1 - toneOf(heights, l.bottom));
    return [
      ...(color ? polygons.flatMap((p) => fills(p, color, source)) : []),
      ...(grid ? gridJoints(grid).map((q) => line(q, tiles, { ...source, role: 'rastr podhledu' })) : []),
    ];
  });
  return [...slopes, ...flat];
}

type Source = Primitive['source'];
const line = (points: readonly Vec2[], stroke: Stroke, source: Source, closed = false): Primitive => ({
  kind: 'line',
  points,
  closed,
  stroke,
  source,
});

/** Výplň plochy; díra se připojí řezem k obrysu, takže nic pod ní nezakryje. */
const fills = (p: PlanePolygon, color: string, source: Source): Primitive[] => [
  { kind: 'fill', polygon: keyhole(p), color, transparency: 0, source },
];

function drawEdges(m: Model, x: ShownCeiling): Primitive[] {
  const id = x.s.ceiling.id;
  const stroke = (key: ItemKey) => x.g.item(key)?.stroke;
  return profiledRuns(m, x.s).flatMap((r): Primitive[] => {
    const { run, profile } = r;
    const [face, slope, rail, curtain] = [
      stroke('ceiling.face'),
      stroke('ceiling.slope'),
      stroke('ceiling.rail'),
      stroke('ceiling.curtain'),
    ];
    const lines = planLines(r).flatMap(({ key, role, points, closed }) => {
      const s = key === 'ceiling.edge' ? face : stroke(key);
      return s ? [line(points, s, { elementId: id, role }, closed)] : [];
    });
    const end =
      slope && profile.hi > 0
        ? [
            line(
              offsetChain(run.chain, profile.hi),
              slope,
              { elementId: id, role: 'konec šikmého čela' },
              run.chain.closed,
            ),
          ]
        : [];
    const hung = run.type.kind === 'curtain' || run.type.kind === 'curtainLed';
    const c = hung && run.place === 'edge' ? curtainLines(run.chain, run.type.width ?? 0) : null;
    return [
      ...end,
      ...lines,
      ...(c && rail ? [line(c.rail, rail, { elementId: id, role: 'kolejnice záclony' })] : []),
      ...(c && curtain
        ? c.waves.map((w) => line(w, curtain, { elementId: id, role: 'záclona v kaslíku' }))
        : []),
    ];
  });
}

/** Rámeček s výškou, u víc skladeb na podlaží i se značkou skladby; do úzké úrovně se nevejde a vynechá se. */
function drawTags(
  m: Model,
  view: View,
  x: ShownCeiling,
  marks: boolean,
  avoid: readonly (readonly Vec2[])[],
): Primitive[] {
  const item = x.g.item('ceiling.tag')?.stroke;
  if (!item) return [];
  const heightMm = levelTextSize(m.display.paperSizes);
  const source = { elementId: x.s.ceiling.id, role: 'výška podhledu' };
  const wide = (t: string) => (textWidth(t, heightMm) + heightMm) * view.scale;
  const flat = x.s.levels.map((l) => ({
    ...{ polygons: polygonsOf(x, l), kind: l.level?.kind ?? ('base' as const) },
    ...{ mark: l.type.mark, text: elevationText(l.bottom) },
  }));
  const tilted = slopeTags(x.s).map((t) => ({ ...t, kind: 'base' as const }));
  return [...flat, ...tilted].flatMap((l): Primitive[] => {
    const cells = [...(marks ? [l.mark] : []), l.text];
    const w = cells.reduce((a, t) => a + wide(t), 0);
    const h = heightMm * 1.5 * view.scale;
    const c = tagPlace(l.polygons, l.kind, w, h, avoid);
    if (!c) return [];
    const box = (x0: number, x1: number): Vec2[] => [
      { x: x0, y: c.y - h / 2 },
      { x: x1, y: c.y - h / 2 },
      { x: x1, y: c.y + h / 2 },
      { x: x0, y: c.y + h / 2 },
    ];
    let from = c.x - w / 2;
    // Role masky zakryje i spáry kazet a lamel pod popiskou.
    const mask = { ...source, role: SYMBOL_MASK_ROLE };
    return [
      { kind: 'fill', polygon: box(from, from + w), color: MASK_COLOR, transparency: 0, source: mask },
      ...cells.flatMap((text): Primitive[] => {
        const [x0, x1] = [from, (from += wide(text))];
        const at = { x: (x0 + x1) / 2, y: c.y };
        return [
          line(box(x0, x1), item, source, true),
          { kind: 'text', at, text, heightMm, angle: 0, color: item.color, source },
        ];
      }),
    ];
  });
}

/** Podhledy podlaží: `under` = plochy a rastr (pod stěnami), `over` = čáry a výšky. */
export function drawCeilingPlan(
  m: Model,
  view: View,
  log?: SkipLog,
): { readonly under: Primitive[]; readonly over: Primitive[] } {
  const list = shownCeilings(m, view).filter((x) => x.s.ceiling.storeyId === view.storeyId);
  const heights = [...new Set(list.flatMap((x) => x.s.levels.map((l) => Math.round(l.bottom))))];
  heights.sort((a, b) => b - a);
  const types = new Set(list.flatMap((x) => x.s.levels.map((l) => l.type.id)));
  const part = (draw: (x: ShownCeiling) => Primitive[]) =>
    list.flatMap(each(log, 'ceiling', draw, (x) => x.s.ceiling.id));
  const devices = fixtureRings(m, view);
  return {
    under: [...part((x) => drawAreas(x, heights)), ...part((x) => drawHatches(m, view, x))],
    over: [
      ...part((x) => drawEdges(m, x)),
      ...part((x) => drawFolds(m, x.s, x.g.item('ceiling.joint')?.stroke)),
      ...group(log, 'electro', () => drawFixtures(m, view)),
      ...part((x) => drawTags(m, view, x, types.size > 1 || !!view.ceilingSheet, devices)),
    ],
  };
}
