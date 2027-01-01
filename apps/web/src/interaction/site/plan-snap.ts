// Přichycení v situaci (standard-rucni-kresleni 2): stejná služba a volby jako v půdorysu, body a hrany dodá jádro.
import {
  fromPlan,
  jtskToLocal,
  planFrame,
  resolveSnap,
  siteHouse,
  siteSnap,
  snapEdgeDirs,
  type Id,
  type SnapResult,
  type Vec2,
  type View,
} from '@bim-light/core';
import type { Viewport } from '../../canvas/viewport.ts';
import { directionReach } from '../../session/direction-reach.ts';
import { objectSnapOn, osnapOption } from '../../session/osnap.ts';
import { SNAP_PX, type Session } from '../../session/session.ts';
import { gridOptions } from '../../session/snap-cache.ts';
import { snapLabel } from '../tools/wall-chain.ts';

export interface PlanSnapAsk {
  readonly from?: Vec2 | null;
  readonly prevDir?: number | null;
  readonly shift?: boolean;
  readonly alt?: boolean;
  readonly guidePoints?: readonly Vec2[];
  readonly exclude?: Id;
}

export const frameOf = (s: Session, v: View | null) => planFrame(s.model.project.georef, v?.sitePlan);

export function snapInSite(
  s: Session,
  v: View | null,
  viewport: Pick<Viewport, 'px'>,
  raw: Vec2,
  o: PlanSnapAsk,
): SnapResult & { readonly label: string | null } {
  const g = frameOf(s, v);
  const tolerance = viewport.px(SNAP_PX);
  const house = (siteHouse(s.model, g)?.outlines ?? []).map((points) => ({ outline: 'slab' as const, ownerId: 'house', points })); // prettier-ignore
  const r = resolveSnap([], raw, {
    ...siteSnap(s.model, g, [raw, ...(o.from ? [o.from] : [])], o.exclude),
    ...gridOptions(s, tolerance),
    from: o.from ?? null,
    prevDir: o.prevDir ?? null,
    guidePoints: o.guidePoints ?? [],
    orthoOnly: !!o.shift !== s.screen.ortho,
    polar: s.screen.polar,
    directionReach: directionReach(s.typed, viewport.px(1)),
    angleStep: 15,
    edgeDirs: snapEdgeDirs([], house),
    tolerance,
    disabled: !!o.alt,
    ...(!objectSnapOn(s) && { noObjects: true }),
    ...osnapOption(s),
    cycle: s.snapCycle,
  });
  return { ...r, guides: s.screen.guides ? r.guides : [], label: r.snap ? snapLabel(r) : null };
}

/** Bod situace v souřadnicích stavby, které berou příkazy přípojek. */
export const toHouse = (s: Session, v: View | null, p: Vec2): Vec2 =>
  jtskToLocal(s.model.project.georef, fromPlan(frameOf(s, v), p));
