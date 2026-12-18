// Popisky listu a jejich oblast (navrh-pdf-podklad 4.4, PM2): texty a odkazové čáry se do shluků kresby
// nepočítají, jen se k nim přidají – popisek mezi dvěma pohledy je tak nespojí. Odkazová čára (od textu
// k věci) patří tam, kam ukazuje její vzdálený konec; text bez odkazu k nejbližší kresbě.
import { dist, type Vec2 } from '../geometry/vec.ts';
import { itemBox, rectGap } from './bbox.ts';
import { layerRole } from './layers.ts';
import type { RefItem, RefRect } from './types.ts';

/** Nejvíc bodů odkazové čáry (úsečka nebo lomená se dvěma zlomy). */
const LEADER_POINTS = 4;

/** Konce otevřené čáry; null = není úsečka ani otevřená lomená čára. */
function openEnds(it: RefItem): [Vec2, Vec2] | null {
  if (it.kind === 'line') return [it.a, it.b];
  if (it.kind !== 'polyline' || it.closed || it.points.length > LEADER_POINTS) return null;
  return [it.points[0] as Vec2, it.points[it.points.length - 1] as Vec2];
}

const pointGap = (p: Vec2, r: RefRect) =>
  Math.hypot(Math.max(0, r.x0 - p.x, p.x - r.x1), Math.max(0, r.y0 - p.y, p.y - r.y1));

export interface Leader {
  /** Index položky čáry a textu (v poli položek listu bez rámečku). */
  readonly item: number;
  readonly text: number;
  /** Vzdálený konec – místo, na které popisek ukazuje. */
  readonly far: Vec2;
}

/**
 * Odkazové čáry: otevřená čára ve stejné hladině (nebo barvě) jako text, která jedním koncem sedí u textu
 * a druhým od něj odchází. Kótovací hladiny se vynechají – vynášecí čáry nejsou odkazy.
 */
export function findLeaders(items: readonly RefItem[], texts: readonly number[]): Leader[] {
  const out: Leader[] = [];
  const boxes = texts.map((t) => itemBox(items[t] as RefItem));
  items.forEach((it, i) => {
    const ends = it.kind === 'text' || layerRole(it.layer) === 'dimension' ? null : openEnds(it);
    if (!ends || dist(ends[0], ends[1]) < 1) return;
    texts.forEach((t, k) => {
      const tx = items[t] as Extract<RefItem, { kind: 'text' }>;
      if (tx.layer !== it.layer && tx.color !== it.color) return;
      const near = Math.max(1, tx.height * 0.6);
      const box = boxes[k] as RefRect;
      const [g0, g1] = [pointGap(ends[0], box), pointGap(ends[1], box)];
      if (Math.min(g0, g1) > near || Math.max(g0, g1) <= near) return;
      out.push({ item: i, text: t, far: g0 <= near ? ends[1] : ends[0] });
    });
  });
  return out;
}

/** Rychlé hledání nejbližší položky kresby (mřížka buněk o velikosti mezery). */
export class BoxIndex {
  private readonly cells = new Map<string, number[]>();

  constructor(
    private readonly boxes: readonly RefRect[],
    private readonly cell: number,
  ) {
    boxes.forEach((b, i) => {
      for (const k of this.keys(b, 0)) this.cells.set(k, [...(this.cells.get(k) ?? []), i]);
    });
  }

  private *keys(b: RefRect, pad: number) {
    const c = this.cell;
    for (let x = Math.floor((b.x0 - pad) / c); x <= Math.floor((b.x1 + pad) / c); x++)
      for (let y = Math.floor((b.y0 - pad) / c); y <= Math.floor((b.y1 + pad) / c); y++) yield `${x},${y}`;
  }

  /** Index nejbližšího obalu do vzdálenosti maxGap; −1 = žádný. */
  nearest(r: RefRect, maxGap: number): number {
    let best = -1;
    let bestGap = Infinity;
    for (const k of this.keys(r, maxGap))
      for (const i of this.cells.get(k) ?? []) {
        const g = rectGap(r, this.boxes[i] as RefRect);
        if (g <= maxGap && g < bestGap) [best, bestGap] = [i, g];
      }
    return best;
  }
}
