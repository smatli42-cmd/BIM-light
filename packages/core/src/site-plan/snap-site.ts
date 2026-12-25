// K čemu se v situaci přichytává kreslení přípojky (standard-rucni-kresleni 3): stavba, hranice parcel, budovy z katastru
// a hotové přípojky. Sítě z technické mapy jsou obrázek, přesný bod nemají, a proto se k nim nechytá nic.
import type { Path, Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import type { SnapDraft } from '../snap/draft-snap.ts';
import type { SnapOutline } from '../snap/outline-snap.ts';
import { boxOf, toPlan, type PlanBox, type PlanFrame } from './frame.ts';
import { siteHouse } from './house.ts';

export interface SiteSnap {
  readonly outlines: readonly SnapOutline[];
  readonly drafts: readonly SnapDraft[];
}

interface Boxed {
  readonly o: SnapOutline;
  readonly box: PlanBox;
}
interface Known {
  readonly key: readonly unknown[];
  readonly outlines: readonly Boxed[];
  readonly drafts: readonly SnapDraft[];
}

/** Obrysy dál od kurzoru a posledního bodu (mm) se vynechají: výřez C.1 má tisíce hran. */
const NEAR = 60_000;
let last: Known | null = null;

function outlinesOf(m: Model, g: PlanFrame): Boxed[] {
  const ring = (ownerId: Id, points: readonly Vec2[]): Boxed[] => {
    const box = boxOf(points);
    return box ? [{ o: { outline: 'slab', ownerId, points }, box }] : [];
  };
  return [
    ...(siteHouse(m, g)?.outlines ?? []).flatMap((r) => ring('house', r)),
    ...(m.site?.parcels ?? []).flatMap((p) =>
      p.rings.flatMap((r) =>
        ring(
          p.id,
          r.map((q) => toPlan(g, q)),
        ),
      ),
    ),
  ];
}

const draftsOf = (m: Model, g: PlanFrame): SnapDraft[] =>
  (m.site?.utilities ?? []).map((u) => {
    const points = u.points.map((q) => toPlan(g, q));
    const segments = points.slice(1).map((end, i): Path => ({ kind: 'line', start: points[i] as Vec2, end }));
    return { ownerId: u.id, segments, points, centers: [], label: 'bod přípojky' };
  });

const near = ({ min, max }: PlanBox, p: Vec2) =>
  p.x > min.x - NEAR && p.x < max.x + NEAR && p.y > min.y - NEAR && p.y < max.y + NEAR;

/** Obrysy a čáry kolem bodů `around` (mm situace); `exclude` = právě tažená přípojka. */
export function siteSnap(m: Model, g: PlanFrame, around: readonly Vec2[], exclude?: Id): SiteSnap {
  const key = [m.site?.parcels, m.site?.utilities, siteHouse(m, g), g];
  if (!last?.key.every((v, i) => v === key[i]))
    last = { key, outlines: outlinesOf(m, g), drafts: draftsOf(m, g) };
  const { outlines, drafts } = last as Known;
  return {
    outlines: outlines.flatMap(({ o, box }) => (around.some((p) => near(box, p)) ? [o] : [])),
    drafts: drafts.filter((d) => d.ownerId !== exclude),
  };
}
