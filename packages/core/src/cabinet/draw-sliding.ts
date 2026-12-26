// Značky posuvných dveří (STAV-nabytek-atyp „Posuvné dveře“): v půdorysu osy kolejí přes otvor a před každým
// křídlem šipka posunu, v pohledu vodorovná šipka na křídle místo úhlopříček otevírání. Krajní křídlo jede
// ke středu (jeden hrot), prostřední oběma směry (dva hroty). Čáry jen z položek kresby (funkce grafiky).
import type { Primitive, Stroke } from '../drawing/primitives.ts';
import type { Vec2 } from '../geometry/index.ts';
import type { ElementGraphics } from '../style/graphics.ts';
import { boardBox, boxOutline, toPlan, type CabinetFrame } from './frame.ts';
import { slidingTracks } from './sliding-tracks.ts';
import { isSlideWing, slideDir, wingIndex } from './sliding.ts';
import type { Board, Cabinet } from './types.ts';

/** Bod šipky: s = podél křídla (místní x), n = kolmo k němu (odsazení od osy šipky). */
export type ArrowPt = readonly [s: number, n: number];

/** Šipka posunu na křídle od x0 do x0 + len: dřík přes prostřední třetinu, hrot ve směru posunu. */
export function slideArrow(x0: number, len: number, dir: -1 | 0 | 1): ArrowPt[][] {
  const [a, b] = [x0 + len / 3, x0 + (2 * len) / 3];
  const h = Math.min(60, len / 8);
  const head = (tip: number, back: number): ArrowPt[] => [
    [tip + back * h, h * 0.6],
    [tip, 0],
    [tip + back * h, -h * 0.6],
  ];
  const out: ArrowPt[][] = [
    [
      [a, 0],
      [b, 0],
    ],
  ];
  if (dir >= 0) out.push(head(b, -1));
  if (dir <= 0) out.push(head(a, 1));
  return out;
}

const line = (points: Vec2[], stroke: Stroke, id: string, role: string): Primitive => ({
  kind: 'line',
  points,
  closed: false,
  stroke,
  source: { elementId: id, role },
});

/** Křídla posuvných dveří skříně v pořadí zleva. */
export const slideWings = (c: Cabinet): Board[] =>
  c.boards.filter(isSlideWing).sort((a, b) => wingIndex(a) - wingIndex(b));

/** Půdorys: osy kolejí (`cabinet.slideTrack`), dolní kolejnice (`cabinet.planTrack`) a šipky posunu před křídly (`cabinet.slideArrow`). */
export function slidePlanMarks(c: Cabinet, f: CabinetFrame, gx: ElementGraphics): Primitive[] {
  const sl = c.sliding;
  const wings = slideWings(c).map((b) => ({ b, k: boardBox(b) }));
  if (!sl || wings.length === 0) return [];
  const out: Primitive[] = [];
  const track = gx.item('cabinet.slideTrack')?.stroke;
  if (track) {
    const x0 = Math.min(...wings.map((w) => w.k.x));
    const x1 = Math.max(...wings.map((w) => w.k.x + w.k.dx));
    const axes = [...new Set(wings.map((w) => w.k.y + w.k.dy / 2))].sort((a, b) => a - b);
    axes.forEach((y, i) =>
      out.push(line([toPlan(f, x0, y), toPlan(f, x1, y)], track, c.id, `kolej ${i + 1}`)),
    );
  }
  const rail = gx.item('cabinet.planTrack')?.stroke;
  const low = slidingTracks(c).find((t) => t.where === 'bottom');
  if (rail && low)
    low.profiles.forEach((rects, i) => {
      const [y0, y1] = [Math.min(...rects.map((r) => r.y0)), Math.max(...rects.map((r) => r.y1))];
      const points = boxOutline(f, { ...low.box, y: y0, dy: y1 - y0 });
      out.push({ ...line(points, rail, c.id, `kolejnice ${i + 1}`), closed: true } as Primitive);
    });
  const arrow = gx.item('cabinet.slideArrow')?.stroke;
  if (arrow) {
    const front = Math.min(...wings.map((w) => w.k.y));
    const y = front - Math.max(40, (c.corpus?.depth ?? 600) / 10);
    for (const { b, k } of wings)
      for (const part of slideArrow(k.x, k.dx, slideDir(sl, wingIndex(b))))
        out.push(
          line(
            part.map(([s, n]) => toPlan(f, s, y + n)),
            arrow,
            c.id,
            `posun ${b.id}`,
          ),
        );
  }
  return out;
}
