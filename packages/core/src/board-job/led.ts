// Klik s LED páskem v ruce: pásek přijde jen do přihrádky pod kurzorem (průchod nábytkem 2026-12-27), s `whole` po celé
// délce desky. Klik do prázdné přihrádky (na záda) ho dá pod desku nad kurzorem, na svislé desce na kliknutou stranu.
import { fittingItemBoxes } from '../cabinet/custom-parts.ts';
import { fittingSide } from '../cabinet/fitting-side.ts';
import { bayPoint, boardAbove, hasLed, type BayAxis } from '../cabinet/led-bay.ts';
import type { Board, Cabinet } from '../cabinet/types.ts';
import type { FaceSpot } from '../item/face-spot.ts';
import { outerSide, uprightSides } from '../item/side-face.ts';
import type { Model } from '../model/types.ts';
import { boxSolid } from './ghost.ts';
import { toCabinet } from './rect.ts';
import type { FittingJob, JobPlan } from './types.ts';

interface In {
  readonly m: Model;
  readonly c: Cabinet;
  readonly b: Board;
  readonly spot: FaceSpot;
}
type Made = Partial<JobPlan> & Pick<JobPlan, 'command'>;

/** Bod kliknutí v soustavě skříně; z hrany desky je vidět jen jedna osa. */
function pointOf(b: Board, spot: FaceSpot): Partial<Record<BayAxis, number>> {
  const at = toCabinet(b, spot.u, spot.v);
  if (b.orientation === 'flat') return { x: at.along };
  return b.orientation === 'side' ? { z: at.z } : { x: at.along, z: at.z };
}

/** Bok z hrany (pohled zepředu) nemá stranu pod kurzorem: pásek svítí dovnitř kusu. */
function sideField(c: Cabinet, b: Board, spot: FaceSpot) {
  if (b.orientation === 'flat') return {};
  const out = b.orientation === 'side' && spot.seen !== 'both' ? outerSide(c, b) : null;
  const inner = out && uprightSides(b).find((q) => q !== out);
  return { side: inner ?? spot.side };
}

export function ledPlan({ m, c, b: seen, spot }: In, j: FittingJob): Made {
  if (seen.role === 'mirror')
    return {
      command: { name: '', params: {} },
      problem: 'Na zrcadlo LED pásek nepatří. Ukažte jinou desku.',
    };
  const point = pointOf(seen, spot);
  const above = !j.whole && seen.role === 'back' ? boardAbove(c, point.x ?? 0, point.z ?? 0) : undefined;
  const b = above ?? seen;
  const own = { kind: 'led', host: b.id, ...(above ? {} : sideField(c, b, spot)) } as const;
  const side = fittingSide(c, b, own) ?? 'bottom';
  const at = j.whole ? {} : bayPoint(c, b, side, point);
  const led = { ...own, ...at };
  const had = hasLed(c, led);
  return {
    ...(above && {
      spot: { host: { board: [c.id, b.id] as const }, side: 'bottom' as const },
      boardId: b.id,
    }),
    command: { name: 'cabinet.addFitting', params: { cabinetId: c.id, ...led } },
    solids: fittingItemBoxes(m, c, { id: '', ...led }).flatMap((k) => k.map((q) => boxSolid(m, c, q))),
    problem: had ? 'LED pásek už tu je.' : null,
  };
}
