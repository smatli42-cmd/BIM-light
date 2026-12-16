// Tělesa a úseky profilového dílce (atyp A3b): každý přímý úsek dráhy = profil tažený mezi rovinami konců;
// v lomu dráhy rovina pokosu (půlí úhel lomu), na začátku a konci kolmý řez. Průřez se rozloží na konvexní
// kusy (cutout/plate.ts), každý kus je konvexní hranol (3D, řez, pohled). Délka úseku pro výpis = nejdelší
// hrana kusu (dlouhá strana pokosu, jak ji truhlář řeže).
import type { Vec3 } from '../covering/frame.ts';
import { convexOf } from '../cutout/plate.ts';
import type { Model } from '../model/types.ts';
import { ringPolygon } from '../profile/contour.ts';
import { profileContour, profileOrigin } from '../profile/profile.ts';
import type { ProfileDef } from '../profile/types.ts';
import { prism } from '../stair/prism.ts';
import { cabinetFrame, toPlan } from './frame.ts';
import { profilePartSolidId, type CabinetProfilePart } from './profile-part.ts';
import type { CabinetSolid } from './solids.ts';
import type { Cabinet } from './types.ts';

const sub = (a: Vec3, b: Vec3): Vec3 => ({ x: a.x - b.x, y: a.y - b.y, z: a.z - b.z });
const add = (a: Vec3, b: Vec3): Vec3 => ({ x: a.x + b.x, y: a.y + b.y, z: a.z + b.z });
const mul = (a: Vec3, k: number): Vec3 => ({ x: a.x * k, y: a.y * k, z: a.z * k });
const dot = (a: Vec3, b: Vec3) => a.x * b.x + a.y * b.y + a.z * b.z;
const cross = (a: Vec3, b: Vec3): Vec3 => ({
  x: a.y * b.z - a.z * b.y,
  y: a.z * b.x - a.x * b.z,
  z: a.x * b.y - a.y * b.x,
});
const norm = (a: Vec3): Vec3 => mul(a, 1 / (Math.hypot(a.x, a.y, a.z) || 1));

/** Úsek dráhy profilového dílce s rovinami konců a délkou. */
export interface PartSegment {
  readonly index: number;
  /** Délka na dlouhé straně (mm, výpis). */
  readonly length: number;
  /** Úhel pokosu na začátku a konci (°, 0 = kolmý řez). */
  readonly cuts: readonly [number, number];
  /** Kusy průřezu: body začátku a konce v lokální soustavě skříně. */
  readonly pieces: readonly { start: Vec3[]; end: Vec3[] }[];
}

/** Osy průřezu pro směr d: vpravo a nahoru (svislý úsek: vpravo = osa x skříně). */
function axes(d: Vec3): { r: Vec3; u: Vec3 } {
  const up = Math.abs(d.z) > 0.999 ? { x: 0, y: -1, z: 0 } : { x: 0, y: 0, z: 1 };
  const r = norm(cross(d, up));
  return { r, u: cross(r, d) };
}

/** Úseky profilového dílce; úsek nulové délky se vynechá. */
export function partSegments(part: CabinetProfilePart, p: ProfileDef): PartSegment[] {
  const pts = part.path.filter(
    (q, i) => i === 0 || Math.hypot(...Object.values(sub(q, part.path[i - 1] as Vec3))) > 0.1,
  );
  const dirs = pts.slice(1).map((q, i) => norm(sub(q, pts[i] as Vec3)));
  const o = profileOrigin(p);
  const ring = ringPolygon(profileContour(p));
  if (ring.length < 3 || !dirs.length) return [];
  const roll = ((part.roll ?? 0) * Math.PI) / 180;
  const local = ring.map((q) => {
    const [x, y] = [q.x - o.x, q.y - o.y];
    return { x: x * Math.cos(roll) - y * Math.sin(roll), y: x * Math.sin(roll) + y * Math.cos(roll) };
  });
  const pieces2 = convexOf(local);
  const plane = (i: number) => {
    const before = dirs[i - 1];
    const after = dirs[i];
    return norm(before && after ? add(before, after) : ((after ?? before) as Vec3));
  };
  const cut = (i: number) => {
    const [a, b] = [dirs[i - 1], dirs[i]];
    return a && b
      ? Math.round(((Math.acos(Math.max(-1, Math.min(1, dot(a, b)))) * 180) / Math.PI / 2) * 10) / 10
      : 0;
  };
  return dirs.map((d, i) => {
    const { r, u } = axes(d);
    const [a, b] = [pts[i] as Vec3, pts[i + 1] as Vec3];
    const [ma, mb] = [plane(i), plane(i + 1)];
    const onto = (base: Vec3, m: Vec3, q: { x: number; y: number }) => {
      const off = add(mul(r, q.x), mul(u, q.y));
      return add(add(base, off), mul(d, -dot(off, m) / dot(d, m)));
    };
    const len = (q: { x: number; y: number }) => dot(sub(onto(b, mb, q), onto(a, ma, q)), d);
    const length = Math.round(Math.max(...local.map(len)) * 10) / 10;
    const pieces = pieces2.map((poly) => ({
      start: poly.map((q) => onto(a, ma, q)),
      end: poly.map((q) => onto(b, mb, q)),
    }));
    return { index: i, length, cuts: [cut(i), cut(i + 1)] as const, pieces };
  });
}

/** Tělesa profilových dílců skříně (klíč `prof:<id>:<úsek>`, další kusy `#2`…). */
export function profilePartSolids(model: Model, c: Cabinet): CabinetSolid[] {
  const f = cabinetFrame(model, c);
  const toModel = (q: Vec3): Vec3 => ({ ...toPlan(f, q.x, q.y), z: f.z0 + q.z });
  return (c.profileParts ?? []).flatMap((part) => {
    const p = model.profiles[part.profileId];
    if (!p) return [];
    const materialId = part.materialId ?? c.roles[part.role]?.materialId ?? null;
    return partSegments(part, p).flatMap((s) =>
      s.pieces.map((pc, k) => {
        const id = profilePartSolidId(part.id, s.index);
        return {
          faces: prism(pc.start.map(toModel), pc.end.map(toModel)),
          key: k ? `${id}#${k + 1}` : id,
          boardId: id,
          materialId,
          clipped: false,
        };
      }),
    );
  });
}
