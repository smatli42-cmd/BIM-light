// Výběr profilových dílců (nohy, luby a sloup stolu, lišty skříně) a vlastní podnože stolu v editoru: díl se vybírá
// celý (`prof:<id>`, `base:<pořadí>`), i když má víc kusů a těles, a klik platí jen na jeho skutečný tvar, ne na obal.
import type { Vec3 } from '../covering/frame.ts';
import type { Vec2 } from '../geometry/index.ts';
import type { Model } from '../model/types.ts';
import { isBaseId } from './custom-base.ts';
import { cabinetFrame, toLocal, type LocalBox } from './frame.ts';
import { isProfilePartId, PROFILE_PART_PREFIX, type CabinetProfilePart } from './profile-part.ts';
import { cabinetSolids, type CabinetSolid } from './solids.ts';
import type { Cabinet } from './types.ts';

/** Je id výběru nebo tělesa profilový dílec nebo vlastní podnož? */
export const isPartPick = (id: string): boolean => isProfilePartId(id) || isBaseId(id);

/** Id výběru z id tělesa (`prof:p1:0` → `prof:p1`); null = jiný dílec. */
export const partPickId = (solidId: string): string | null =>
  isPartPick(solidId) ? solidId.split(':').slice(0, 2).join(':') : null;

export const profilePickId = (part: Pick<CabinetProfilePart, 'id'>): string =>
  `${PROFILE_PART_PREFIX}${part.id}`;

/** Profilový dílec podle id výběru. */
export const pickedProfilePart = (c: Cabinet, pickId: string): CabinetProfilePart | undefined =>
  c.profileParts?.find((p) => profilePickId(p) === pickId);

const solidsOf = (m: Model, c: Cabinet, pickId: string): CabinetSolid[] =>
  cabinetSolids(m, c).filter((x) => partPickId(x.boardId) === pickId);

/** Id těles vybraného dílu (zvýraznění ve 3D). */
export const partSolidIds = (m: Model, c: Cabinet, pickId: string): string[] => [
  ...new Set(solidsOf(m, c, pickId).map((x) => x.boardId)),
];

/** Obrysy ploch tělesa; dutý profil plným obalem, ať jde kliknout i do dutiny. */
export const pickFaces = (x: CabinetSolid): readonly (readonly Vec3[])[] =>
  (x.clipped ? null : x.bulk) ?? x.faces;

/** Obal vybraného dílu v soustavě skříně; null = díl už není. */
export function pickedPartBox(m: Model, c: Cabinet, pickId: string): LocalBox | null {
  const f = cabinetFrame(m, c);
  const ps = solidsOf(m, c, pickId)
    .flatMap((x) => pickFaces(x).flat())
    .map((p) => ({ ...toLocal(f, p), z: p.z - f.z0 }));
  if (!ps.length) return null;
  const r = (v: number) => Math.round(v * 1000) / 1000;
  const lo = (k: 'x' | 'y' | 'z') => r(Math.min(...ps.map((p) => p[k])));
  const size = (k: 'x' | 'y' | 'z') => r(Math.max(...ps.map((p) => p[k])) - lo(k));
  return { x: lo('x'), y: lo('y'), z: lo('z'), dx: size('x'), dy: size('y'), dz: size('z') };
}

const toSegment = (a: Vec2, b: Vec2, p: Vec2): number => {
  const [dx, dy] = [b.x - a.x, b.y - a.y];
  const n = dx * dx + dy * dy;
  const t = n ? Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / n)) : 0;
  return Math.hypot(p.x - a.x - dx * t, p.y - a.y - dy * t);
};

/** Leží bod v ploše nebo nejvýš `tol` od její hrany? */
export function inFace(face: readonly Vec2[], p: Vec2, tol: number): boolean {
  let odd = false;
  for (const [i, a] of face.entries()) {
    const b = face[(i + 1) % face.length] as Vec2;
    if (toSegment(a, b, p) <= tol + 1e-6) return true;
    if (a.y > p.y !== b.y > p.y && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x) odd = !odd;
  }
  return odd;
}

/** Díly pod bodem půdorysu (vlastní soustava skříně) s výškou horního líce. */
export function partsAtPlan(m: Model, c: Cabinet, q: Vec2, tol: number): { id: string; top: number }[] {
  const f = cabinetFrame(m, c);
  const out = new Map<string, number>();
  for (const x of cabinetSolids(m, c)) {
    const id = partPickId(x.boardId);
    if (!id) continue;
    const faces = pickFaces(x);
    if (!faces.some((face) => inFace(face.map((p) => toLocal(f, p)), q, tol))) continue; // prettier-ignore
    out.set(id, Math.max(out.get(id) ?? -Infinity, ...faces.flat().map((p) => p.z - f.z0)));
  }
  return [...out].map(([id, top]) => ({ id, top }));
}
