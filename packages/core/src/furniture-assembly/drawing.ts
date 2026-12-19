// Výkres atypu sestavy (A5, navrh-atyp-nabytek-2 kap. 5 bod 6): půdorys oříznutý kolem celé sestavy, pohled A
// na čelo celé sestavy a svislý řez každým členem – stejné pohledy jako výkres atypu skříně (cabinet/atyp.ts),
// jen obálka je přes všechny členy. Osa pohledu = osa prvního člena (spodní řada zleva).
import {
  ATYP_MARGIN,
  atypSilhouette,
  corners,
  frontAhead,
  rangeOf,
  type AtypShape,
} from '../cabinet/atyp.ts';
import { cabinetFrame, toLocal, toPlan } from '../cabinet/frame.ts';
import type { Cabinet } from '../cabinet/types.ts';
import type { DraftPath } from '../drafting/types.ts';
import type { Vec2 } from '../geometry/index.ts';
import type { Model } from '../model/types.ts';

/** Výřez půdorysu: obálka všech členů + okraj. */
export function assemblyPlanCrop(m: Model, members: readonly Cabinet[]): { min: Vec2; max: Vec2 } {
  const ps = members.flatMap((c) => corners(m, c));
  const xs = ps.map((p) => p.x);
  const ys = ps.map((p) => p.y);
  return {
    min: { x: Math.min(...xs) - ATYP_MARGIN, y: Math.min(...ys) - ATYP_MARGIN },
    max: { x: Math.max(...xs) + ATYP_MARGIN, y: Math.max(...ys) + ATYP_MARGIN },
  };
}

/** Pohled A na celou sestavu: rovina před nejpřednějším čelem, přes šířku všech členů + okraj. */
export function assemblyFrontShape(m: Model, members: readonly Cabinet[]): AtypShape {
  const first = members[0];
  if (!first) throw new Error('Sestava bez členů');
  const f = cabinetFrame(m, first);
  const local = members.flatMap((c) => corners(m, c)).map((p) => toLocal(f, p));
  const x0 = Math.min(...local.map((p) => p.x));
  const x1 = Math.max(...local.map((p) => p.x));
  const y0 = Math.min(...local.map((p) => p.y));
  const y1 = Math.max(...local.map((p) => p.y));
  const ahead = Math.min(...members.map((c) => frontAhead(m, c)));
  return {
    start: toPlan(f, x0 - ATYP_MARGIN, y0 - ahead),
    end: toPlan(f, x1 + ATYP_MARGIN, y0 - ahead),
    depth: ahead + (y1 - y0) + ATYP_MARGIN,
    direction: 'left',
    range: rangeOf(m, first),
  };
}

/** Silueta člověka vlevo od prvního člena (spodní řada zleva). */
export function assemblySilhouette(m: Model, members: readonly Cabinet[], front: AtypShape): DraftPath {
  const first = members[0];
  if (!first) throw new Error('Sestava bez členů');
  return atypSilhouette(m, first, front);
}
