// Výchozí hodnoty nového trámu z typu (docs/maketa-editor-typu-ostatni.md 2.4): průřez prvku krovu a zakončení
// konců. Platí jen při vzniku trámu – hotový má svoje zakončení a změna typu ho nemění (Archicad Default Settings).
import type { Vec3 } from '../covering/frame.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { allRoofs } from '../roof/queries.ts';
import { pointInPolygon } from '../selection/pick.ts';
import { elementAtPoint } from './auto-join.ts';
import { beamAxis } from './geometry.ts';
import { DEFAULT_BEAM_TYPE } from './library.ts';
import { allBeams } from './queries.ts';
import type { Beam, BeamEndCut, BeamRole, BeamType, BeamTypeCut } from './types.ts';
import { len3, sub3 } from './vec3.ts';

/**
 * Výchozí typ prvku krovu: průřez z knihovny, a když ho projekt už nemá, typ s tímto prvkem, jinak první
 * obdélníkový a nakonec jakýkoli.
 */
export function defaultBeamType(m: Pick<Model, 'beamTypes'>, role: BeamRole): BeamType | undefined {
  const own = m.beamTypes[DEFAULT_BEAM_TYPE[role]];
  if (own) return own;
  const all = Object.values(m.beamTypes);
  return all.find((t) => t.role === role) ?? all.find((t) => t.profile.kind === 'rect') ?? all[0];
}

export const defaultBeamTypeId = (m: Pick<Model, 'beamTypes'>, role: BeamRole): Id =>
  defaultBeamType(m, role)?.id ?? DEFAULT_BEAM_TYPE[role];

/** Jak daleko od konce se hledá prvek pro zakončení „k prvku“ a „pokos“ (mm, od nejbližšího). */
const REACH = [3, 50, 150, 500] as const;

function elementCut(m: Model, b: Beam, p: Vec3): BeamEndCut | undefined {
  const own = new Set([b.id]);
  for (const tol of REACH) {
    const elementId = elementAtPoint(m, p, own, tol);
    if (elementId) return { kind: 'element', elementId };
  }
  return undefined;
}

/** Pokos s trámem, který u konce začíná nebo končí. */
function miterCut(m: Model, b: Beam, p: Vec3): BeamEndCut | undefined {
  let best: { id: Id; d: number } | null = null;
  for (const o of allBeams(m)) {
    if (o.id === b.id || o.variant.kind !== 'main') continue;
    const ax = beamAxis(m, o);
    const d = Math.min(len3(sub3(ax.a, p)), len3(sub3(ax.b, p)));
    if (d <= REACH[3] && (!best || d < best.d)) best = { id: o.id, d };
  }
  return best ? { kind: 'miter', elementId: best.id } : undefined;
}

/** Střecha podlaží nad středem trámu. */
function roofCut(m: Model, b: Beam, kind: 'roof' | 'roofPlane'): BeamEndCut | undefined {
  const mid = { x: (b.start.x + b.end.x) / 2, y: (b.start.y + b.end.y) / 2 };
  const roof = allRoofs(m).find((r) => r.storeyId === b.storeyId && pointInPolygon(mid, r.outline));
  return roof && { kind, roofId: roof.id };
}

/** Zakončení konce `p` podle typu; vztah, který nemá k čemu, a kolmý konec = nic (kolmo k ose). */
function cutAt(m: Model, b: Beam, cut: BeamTypeCut | undefined, p: Vec3): BeamEndCut | undefined {
  if (!cut || cut.kind === 'square') return undefined;
  if (cut.kind === 'angle') return { kind: 'angle', angle: cut.angle ?? DEFAULT_CUT_ANGLE };
  if (cut.kind === 'element') return elementCut(m, b, p);
  if (cut.kind === 'miter') return miterCut(m, b, p);
  if (cut.kind === 'roof' || cut.kind === 'roofPlane') return roofCut(m, b, cut.kind);
  return { kind: cut.kind };
}

/** Úhel zakončení „pod úhlem“, než ho uživatel změní (°). */
export const DEFAULT_CUT_ANGLE = 30;

/** Výchozí zakončení nového trámu `b` podle jeho typu. */
export function typeEndCuts(m: Model, b: Beam, t: BeamType): Pick<Beam, 'startCut' | 'endCut'> {
  if (!t.startCut && !t.endCut) return {};
  const ax = beamAxis(m, b);
  const [startCut, endCut] = [cutAt(m, b, t.startCut, ax.a), cutAt(m, b, t.endCut, ax.b)];
  // Trám položený celý na jednom prvku se k němu na obou koncích nepřipojí (jako automatické spoje).
  if (startCut?.kind === 'element' && endCut?.kind === 'element' && startCut.elementId === endCut.elementId)
    return {};
  return { ...(startCut && { startCut }), ...(endCut && { endCut }) };
}
