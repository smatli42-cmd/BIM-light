// Kontrola atik ploché střechy (STAV-plocha-strecha P2, akceptační list 5–6; návrh 3): atika nižší než
// vytažení hydroizolace nad povrch (výchozí 150 mm) a u pochozí střechy atika nebo zábradlí pod 1000 mm.
// Varují, nebrání (jako model.check u stěn).
import { mid, nearestOnPath, type Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import { isMain } from '../fixture/main.ts';
import type { Model } from '../model/types.ts';
import { allSlabs } from '../slab/queries.ts';
import { railingPath, railingPieces } from '../railing/path.ts';
import { parapetEdges, slabUpturn, slabWalkable, type ParapetEdge } from './find.ts';
import { FALL_GUARD_HEIGHT } from './types.ts';

export type ParapetCheckKind = 'parapet' | 'fallGuard';

export interface ParapetIssue {
  readonly kind: ParapetCheckKind;
  readonly wallIds: readonly Id[];
  readonly at: Vec2;
  readonly message: string;
}

/** Zábradlí do této vzdálenosti od hrany (mm) ji chrání (Rozhodl Code P2-5). */
const GUARD_REACH = 1000;

/** Půdorysné trasy zábradlí podlaží s výškou aspoň 1000 (bez zadané výšky se počítá 1000). */
function guards(model: Model, storeyId: Id): Vec2[][] {
  return Object.values(model.railings ?? {})
    .filter((r) => r.storeyId === storeyId && (r.height ?? FALL_GUARD_HEIGHT) >= FALL_GUARD_HEIGHT)
    .flatMap((r) => {
      const pieces = railingPieces(model, r);
      return typeof pieces === 'string' ? [] : [railingPath(pieces).map((p) => ({ x: p.x, y: p.y }))];
    });
}

function nearPolyline(p: Vec2, pts: readonly Vec2[]): boolean {
  for (let i = 0; i + 1 < pts.length; i++) {
    const [a, b] = [pts[i] as Vec2, pts[i + 1] as Vec2];
    if (nearestOnPath({ kind: 'line', start: a, end: b }, p).distance <= GUARD_REACH) return true;
  }
  return false;
}

const mm = (v: number) => `${Math.round(v)} mm`;

function edgeIssues(model: Model, e: ParapetEdge, rails: Vec2[][]): ParapetIssue[] {
  const above = e.wallTop - e.surfaceTop;
  const at = mid(e.a, e.b);
  const out: ParapetIssue[] = [];
  const up = slabUpturn(model, e.slab);
  if (above < up)
    out.push({
      kind: 'parapet',
      wallIds: [e.wall.id],
      at,
      message: `Atika je jen ${mm(above)} nad povrchem střechy – hydroizolace se vytahuje ${mm(up)}`,
    });
  const guarded = above >= FALL_GUARD_HEIGHT || rails.some((r) => nearPolyline(at, r));
  if (slabWalkable(model, e.slab) && !guarded)
    out.push({
      kind: 'fallGuard',
      wallIds: [e.wall.id],
      at,
      message: `Pochozí střecha: atika je jen ${mm(above)} nad povrchem a chybí zábradlí ${mm(FALL_GUARD_HEIGHT)}`,
    });
  return out;
}

export function checkParapets(model: Model, storeyId?: Id): ParapetIssue[] {
  return allSlabs(model)
    .filter((s) => s.slabFunction === 'roof' && isMain(s))
    .filter((s) => !storeyId || s.storeyId === storeyId)
    .flatMap((s) => {
      const rails = slabWalkable(model, s) ? guards(model, s.storeyId) : [];
      return parapetEdges(model, s).flatMap((e) => edgeIssues(model, e, rails));
    });
}
