// Líc při kreslení: (1) úhlový krok trvá i na protějším líci – bod = průsečík paprsku „rovně / pravý úhel“
// s lícem; (2) bod na líci se zaokrouhlí na 10 mm (délka od předchozího bodu, jinak poloha po líci).
import {
  add,
  dist,
  dot,
  len,
  mul,
  pathIntersections,
  sub,
  tangentAt,
  type Path,
  type Vec2,
} from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { WallGeometry } from '../wall/geometry.ts';
import type { WallFace } from '../wall/types.ts';
import { ROUND_STEP, type SnapCandidate } from './types.ts';
import { inDirection } from './direction.ts';
import { nearestStep, roundTo } from './angle.ts';

const OUTER: readonly WallFace[] = ['ref', 'opp'];
const FAR = 1e7;

/** Bod na přímém líci zaokrouhlený na 10 mm; s předchozím bodem se zaokrouhluje délka. */
export function roundOnFace(face: Path, p: Vec2, from: Vec2 | null): Vec2 {
  if (face.kind !== 'line') return p;
  const d = tangentAt(face, 'start');
  const l = dist(face.start, face.end);
  if (!from) {
    const t = roundTo(dot(sub(p, face.start), d));
    return t >= 0 && t <= l ? add(face.start, mul(d, t)) : p;
  }
  const r = roundTo(dist(from, p));
  const t0 = dot(sub(from, face.start), d);
  const foot = add(face.start, mul(d, t0));
  const h = dist(from, foot);
  if (r < h) return p;
  const w = Math.sqrt(r * r - h * h);
  const tp = dot(sub(p, face.start), d);
  const t = Math.abs(t0 + w - tp) < Math.abs(t0 - w - tp) ? t0 + w : t0 - w;
  const maxShift = (ROUND_STEP * r) / Math.max(w, 1e-9);
  return t >= 0 && t <= l && Math.abs(t - tp) <= maxShift ? add(face.start, mul(d, t)) : p;
}

export interface RayOptions {
  readonly from: Vec2;
  readonly prevDir: number | null;
  readonly orthoOnly: boolean;
  readonly priority: number;
  /** Úhlový krok (°) a směry hran – stejné jako snapAngle, ať zámek platí pro každý nabízený směr. */
  readonly step?: number | undefined;
  readonly edgeDirs?: readonly number[] | undefined;
  /** Dosah přitažení směru (mm) – direction.ts. */
  readonly reach?: number | undefined;
  /** Čáry mimo stěny (2D kresba, obrysy desek, razítka a rámečku), se kterými se paprsek protne. */
  readonly paths?: readonly RayPath[];
}

export interface RayPath {
  readonly path: Path;
  readonly label: string;
  readonly ownerId?: Id | undefined;
}

/**
 * Zamčený směr od předchozího bodu (Shift = 0 / 90°, jinak úhlový krok podle `inDirection`); null = volný.
 * Standard ručního kreslení: zámek směru má přednost před bodem na čáře (připomínka uživatele 2026-12-13).
 */
export function lockedRay(raw: Vec2, o: RayOptions): { u: Vec2; label: string } | null {
  const v = sub(raw, o.from);
  if (len(v) < 1e-6) return null;
  const steps = { ...(o.step && { step: o.step }), ...(o.edgeDirs && { edgeDirs: o.edgeDirs }) };
  const st = nearestStep(Math.atan2(v.y, v.x), o.prevDir, o.orthoOnly, steps);
  if (!o.orthoOnly && !inDirection(st.diff, len(v), o.reach)) return null;
  return { u: { x: Math.cos(st.angle), y: Math.sin(st.angle) }, label: st.label };
}

/** Leží bod na zamčeném paprsku (přímka z `from` ve směru `u`)? */
export const onRay = (p: Vec2, from: Vec2, u: Vec2): boolean =>
  Math.abs((p.x - from.x) * u.y - (p.y - from.y) * u.x) < 1e-3;

/** Průsečíky zamčeného paprsku s líci stěn a čarami v dosahu kurzoru („líc + rovně“, „na čáře + 15°“). */
export function rayFaceCandidates(
  geoms: readonly WallGeometry[],
  raw: Vec2,
  tol: number,
  o: RayOptions,
): SnapCandidate[] {
  const lock = lockedRay(raw, o);
  if (!lock) return [];
  const ray: Path = { kind: 'line', start: o.from, end: add(o.from, mul(lock.u, FAR)) };
  const near = (p: Vec2) => dist(p, o.from) >= 1e-6 && dist(p, raw) <= tol;
  const out: SnapCandidate[] = [];
  for (const g of geoms)
    for (const f of OUTER)
      for (const p of pathIntersections(ray, g.faces[f], 1e-6)) {
        if (dist(p, o.from) < 1 || dist(p, raw) > tol) continue;
        const label = `líc + ${lock.label}`;
        out.push({ point: p, kind: 'face', label, priority: o.priority, wallId: g.wallId, face: f });
      }
  for (const r of o.paths ?? [])
    for (const p of pathIntersections(ray, r.path, 1e-6))
      if (near(p))
        out.push({
          point: p,
          kind: 'face',
          label: `${r.label} + ${lock.label}`,
          priority: o.priority,
          ownerId: r.ownerId,
        });
  return out;
}
