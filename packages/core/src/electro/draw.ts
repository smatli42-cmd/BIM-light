// Kresba elektro prvku v půdorysu (koncepce 3, základy 5, 11, 29): značka v pevné velikosti na papíře,
// kolmo k líci stěny, posunutá a natočená podle instance; popisek označení a výšky (výška jen když se
// liší od výchozí výšky typu), posunutá značka má odkazovou čáru. Co se kreslí a čím, říkají položky kresby
// `electro.*` (look.ts).
import type { Primitive, Stroke } from '../drawing/primitives.ts';
import { add, mul, type Vec2 } from '../geometry/index.ts';
import type { Model } from '../model/types.ts';
import { drawShapes, type ShapeContext } from './draw-shapes.ts';
import {
  electroFrame,
  electroHeight,
  heightDiffers,
  symbolFrame,
  toWorld,
  type ElectroFrame,
} from './place.ts';
import { shapesExtent, symbolShapes } from './symbol.ts';
import type { ElectroLook, ElectroTextLook } from './look.ts';
import type { ElectroElement } from './types.ts';

/** Měřítko a vzhled z položek kresby. */
export interface ElectroDrawOptions {
  readonly scale: number;
  readonly look: ElectroLook;
  /** Čára slotu jiné skupiny než typ (datová a anténní zásuvka v rámečku); chybí = čára značky prvku. */
  readonly slotStroke?: (glyph: string) => Stroke | null | undefined;
}

/** Popisek výšky: „+1150“ (mm nad podlahou), „−300“ pod podlahou. */
export const heightLabel = (h: number): string => (h < 0 ? `−${Math.abs(h)}` : `+${h}`);

type Line = ElectroTextLook & { readonly text: string };

/** Řádky popisku prvku (označení, výška při odlišné výšce). */
function labelLines(m: Model, el: ElectroElement, look: ElectroLook): Line[] {
  const h = electroHeight(m, el);
  return [
    ...(look.mark && el.mark ? [{ ...look.mark, text: el.mark }] : []),
    ...(look.height && h !== null && heightDiffers(m, el) ? [{ ...look.height, text: heightLabel(h) }] : []),
  ];
}

/** Řádkování a mezera od značky (× výška textu). */
const LINE = 1.3;
const GAP = 0.4;

/** Odhad šířky textu (mm na papíře) – stejný poměr jako razítko místnosti. */
const textWidth = (t: string, h: number) => t.length * h * 0.62;

function labels(
  lines: readonly Line[],
  f: ElectroFrame,
  ext: ReturnType<typeof shapesExtent>,
  c: Pick<ShapeContext, 'unit' | 'source'>,
  o: ElectroDrawOptions,
  wall: boolean,
): Primitive[] {
  const heights = lines.map((l) => l.size * LINE * o.scale);
  const bw = Math.max(...lines.map((l) => textWidth(l.text, l.size))) * o.scale;
  const bh = heights.reduce((a, h) => a + h, 0);
  const gap = Math.max(...lines.map((l) => l.size)) * GAP * o.scale;
  let center: Vec2;
  if (wall) {
    const n = f.ey;
    const reach = ext.y1 * c.unit + gap + (Math.abs(n.x) * bw) / 2 + (Math.abs(n.y) * bh) / 2;
    center = add(add(f.origin, mul(f.ex, ((ext.x0 + ext.x1) / 2) * c.unit)), mul(n, reach));
  } else {
    // Volný prvek: popisek vpravo od obálky značky, svisle na jejím středu (jako řádek legendy).
    const mid = toWorld(f, 0, ((ext.y0 + ext.y1) / 2) * c.unit);
    const right = Math.max(...[ext.x0, ext.x1].map((x) => toWorld(f, x * c.unit, 0).x - f.origin.x));
    center = { x: mid.x + right + gap + bw / 2, y: mid.y };
  }
  let top = center.y + bh / 2;
  return lines.map((l, i): Primitive => {
    const h = heights[i] as number;
    const at = { x: center.x, y: top - h / 2 };
    top -= h;
    return {
      kind: 'text',
      at,
      text: l.text,
      heightMm: l.size,
      angle: 0,
      color: l.color,
      ...(l.font && { font: l.font }),
      source: { ...c.source, role: 'popisek elektro' },
    };
  });
}

/** Primitiva jednoho prvku; prázdné, když hostitel nebo typ chybí. */
export function drawElectroElement(m: Model, el: ElectroElement, o: ElectroDrawOptions): Primitive[] {
  const { look } = o;
  const base = electroFrame(m, el);
  if (!base || !look.visible) return [];
  const sizeMm = el.symbol?.size ?? look.symbolSize;
  const unit = sizeMm * o.scale;
  const f = symbolFrame(base, el, o.scale);
  const c = { frame: f, unit, sizeMm, source: { elementId: el.id, role: 'značka elektro' } };
  const placed = symbolShapes(m, el, unit, look.board);
  const out = placed.flatMap((p) => {
    const stroke = (p.glyph && o.slotStroke?.(p.glyph)) || look.symbol;
    return look.symbol && stroke ? drawShapes(p.shapes, p.dx, { ...c, stroke }) : [];
  });
  const shifted = Math.hypot(f.origin.x - base.origin.x, f.origin.y - base.origin.y) > 1e-6;
  if (shifted && look.leader)
    out.push({
      kind: 'line',
      points: [base.origin, f.origin],
      closed: false,
      stroke: look.leader,
      source: { elementId: el.id, role: 'odkazová čára elektro' },
    });
  const lines = labelLines(m, el, look);
  if (lines.length) out.push(...labels(lines, f, shapesExtent(placed), c, o, el.host.kind === 'wall'));
  return out;
}
