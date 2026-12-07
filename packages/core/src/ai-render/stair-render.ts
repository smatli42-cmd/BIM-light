// Obrázek schodiště pro AI (navrh-schodiste-2 část 3, etapa K0, nástroj drawing.render): půdorys podlaží ve
// výřezu kolem schodiště se všemi čísly stupňů, nebo řez schodištěm v ose prvního ramene; s hlavními kótami.
// Kresba je táž jako na webu (drawView / drawSection přes funkci grafiky); nic se neukládá – pohled a řez se
// upraví jen v kopii modelu pro tento obrázek.
import { sectionCreate } from '../commands/section/section.ts';
import { drawingToSvg } from '../drawing/svg.ts';
import type { Drawing, Primitive } from '../drawing/primitives.ts';
import { add, cross, dist, mul, sub, type Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import { MAIN_MODEL, type Model } from '../model/types.ts';
import { drawSection } from '../section/draw.ts';
import { annotationFacts } from '../section/facts.ts';
import { boxOf, grow, stairPoints, type Box } from '../stair/context.ts';
import { stairGeometry, type StairGeometry } from '../stair/geometry.ts';
import { resolveGraphics } from '../style/graphics.ts';
import { drawView } from '../view/draw-view.ts';
import { workingViewOf } from '../view/working.ts';
import type { View } from '../view/types.ts';
import type { Stair } from '../stair/types.ts';
import { dimension } from './dims.ts';

export type RenderKind = 'plan' | 'section';

export interface RenderInput {
  readonly stairId: Id;
  readonly kind: RenderKind;
  /** Okraj výřezu kolem schodiště (mm modelu). */
  readonly margin: number;
  readonly widthPx: number;
  readonly scale: number;
}

export interface RenderResult {
  readonly kind: RenderKind;
  readonly svg: string;
  readonly width: number;
  readonly height: number;
  readonly scale: number;
  /** Co obrázek ukazuje (pro AI, slovy). */
  readonly caption: string;
}

const RENDER_ID = '__ai_render__';
/** Odstup kótovací čáry od okraje výřezu (mm na papíře). */
const EDGE_MM = 8;

/** Pohled podlaží pro kresbu: pracovní okno, jinak první pohled podlaží, jinak kopie jiného pohledu. */
function planView(m: Model, storeyId: Id): View | null {
  const v =
    workingViewOf(m, storeyId) ??
    Object.values(m.views).find((x) => x.storeyId === storeyId) ??
    Object.values(m.views)[0];
  return v ? { ...v, storeyId } : null;
}

/** Kopie modelu jen pro obrázek: pohled s výřezem a měřítkem, styl s čísly všech stupňů. */
function planModel(m: Model, view: View, box: Box, scale: number): Model {
  const style = m.display.styles[view.styleId];
  const styles = style
    ? {
        ...m.display.styles,
        [style.id]: { ...style, stairSymbol: { ...style.stairSymbol, numbers: 'all' as const } },
      }
    : m.display.styles;
  // Jemná podrobnost: čísla stupňů a popis n × h × b se kreslí jen v ní (katalog-schodiste 19–26).
  const v: View = {
    ...view,
    id: RENDER_ID,
    crop: box,
    scale,
    temporary: null,
    local: { ...view.local, detail: 'fine' },
  };
  return { ...m, views: { ...m.views, [RENDER_ID]: v }, display: { ...m.display, styles } };
}

const dimGraphics = (m: Model, view: View) =>
  resolveGraphics(m.display, view, annotationFacts(RENDER_ID, 'dimension')).effect;

const thousands = (v: number) => String(Math.round(v)).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');

function caption(g: StairGeometry): string {
  const s = g.steps;
  const per = g.skeleton.flights.map((f) => f.risers).join(' + ');
  return `H = ${Math.round(s.height)} mm, ${s.risers} výšek (${per}) × ${s.riser.toFixed(1).replace('.', ',')} mm`;
}

function renderPlan(m: Model, s: Stair, g: StairGeometry, p: RenderInput) {
  const view = planView(m, s.storeyId);
  if (!view) return 'Projekt nemá žádný pohled půdorysu';
  const stairBox = boxOf(stairPoints(s)) ?? {
    min: s.points[0] ?? { x: 0, y: 0 },
    max: s.points[0] ?? { x: 0, y: 0 },
  };
  const box = grow(stairBox, p.margin);
  const model = planModel(m, view, box, p.scale);
  const d = drawView(model, RENDER_ID);
  const ge = dimGraphics(model, view);
  const { min, max } = stairBox;
  // Kóty u okraje výřezu (mimo stěny kolem schodiště), vynášecí čáry od schodiště.
  const yDim = box.min.y + EDGE_MM * p.scale;
  const xDim = box.min.x + EDGE_MM * p.scale;
  const dims: Primitive[] = [
    ...dimension({ x: min.x, y: yDim }, { x: max.x, y: yDim }, { x: 0, y: -1 }, p.scale, ge, { from: min.y }),
    ...dimension({ x: xDim, y: max.y }, { x: xDim, y: min.y }, { x: -1, y: 0 }, p.scale, ge, { from: min.x }),
  ];
  return { drawing: { ...d, primitives: [...d.primitives, ...dims] }, box };
}

interface Cut {
  start: Vec2;
  end: Vec2;
  depth: number;
  direction: 'left' | 'right';
}

/**
 * Čára řezu v ose prvního ramene, prodloužená přes celé schodiště; pohled na tu stranu, kde leží většina
 * schodiště (ostatní ramena a podesty jsou v pohledu za rovinou řezu).
 */
function sectionLine(g: StairGeometry, around: Box, stair: Box): Cut | string {
  const walk = g.skeleton.flights[0]?.walk ?? [];
  const a = walk[0];
  const b = walk[walk.length - 1];
  if (!a || !b || dist(a, b) < 1) return 'Schodiště nemá první rameno pro řez';
  const dir = mul(sub(b, a), 1 / dist(a, b));
  const reach = dist(around.min, around.max);
  const center = mul(add(stair.min, stair.max), 0.5);
  const direction = cross(dir, sub(center, a)) < -1 ? 'right' : 'left';
  return { start: sub(a, mul(dir, reach)), end: add(b, mul(dir, reach)), depth: reach, direction };
}

function renderSection(m: Model, s: Stair, g: StairGeometry, p: RenderInput) {
  const stairBox = boxOf(stairPoints(s)) ?? {
    min: s.points[0] ?? { x: 0, y: 0 },
    max: s.points[0] ?? { x: 0, y: 0 },
  };
  const line = sectionLine(g, grow(stairBox, p.margin), stairBox);
  if (typeof line === 'string') return line;
  let n = 0;
  const ctx = { newId: () => `${RENDER_ID}${++n}`, variant: MAIN_MODEL };
  const r = sectionCreate.run(m, { ...line, scale: p.scale, name: 'Řez pro AI' }, ctx);
  const id = r.created?.[0] as Id;
  const sec = r.model.sections[id];
  if (!sec) return 'Řez schodištěm se nepodařilo vytvořit';
  const d = drawSection(r.model, id);
  const own = d.primitives.flatMap((q) => (q.source.elementId === s.id ? primitivePoints(q) : []));
  const box0 = boxOf(own) ?? { min: { x: 0, y: g.bottom }, max: { x: 1000, y: g.top } };
  const box = grow({ min: { x: box0.min.x, y: g.bottom }, max: { x: box0.max.x, y: g.top } }, p.margin);
  const ge = resolveGraphics(r.model.display, sec, annotationFacts(id, 'dimension')).effect;
  const xDim = box.max.x - EDGE_MM * p.scale;
  const dims = dimension({ x: xDim, y: g.bottom }, { x: xDim, y: g.top }, { x: 1, y: 0 }, p.scale, ge, {
    text: `H = ${thousands(g.top - g.bottom)}`,
    from: box0.max.x,
  });
  return { drawing: { ...d, primitives: [...d.primitives, ...dims] }, box };
}

function primitivePoints(q: Primitive): Vec2[] {
  if (q.kind === 'line') return [...q.points];
  if (q.kind === 'text') return [q.at];
  return [...q.polygon];
}

/** Obrázek schodiště jako SVG; při chybě text chyby. */
export function renderStair(m: Model, p: RenderInput, pens = m.display.penTable): RenderResult | string {
  const s = m.stairs?.[p.stairId];
  if (!s) return `Schodiště ${p.stairId} neexistuje`;
  const g = stairGeometry(m, s);
  if (typeof g === 'string') return g;
  const r = p.kind === 'plan' ? renderPlan(m, s, g, p) : renderSection(m, s, g, p);
  if (typeof r === 'string') return r;
  const out = drawingToSvg(r.drawing as Drawing, { pens, box: r.box, widthPx: p.widthPx });
  const what = p.kind === 'plan' ? 'Půdorys podlaží ve výřezu kolem schodiště' : 'Řez v ose prvního ramene';
  return { kind: p.kind, ...out, scale: p.scale, caption: `${what} (1:${p.scale}); ${caption(g)}` };
}
