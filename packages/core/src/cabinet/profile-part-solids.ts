// Tělesa a kusy profilového dílce (atyp A3b): dráha se rozloží na tětivy (oblouky po 3°, part-path.ts), každá
// tětiva = profil tažený mezi rovinami konců (rovina půlí úhel sousedních tětiv – po oblouku plynule, v ostrém
// lomu pokos), na začátku a konci otevřené dráhy kolmý řez. Kus lišty = tětivy mezi ostrými lomy. Průřez se rozloží na konvexní
// kusy (cutout/plate.ts, dutina trubky a jeklu zůstane dutinou), každý kus je konvexní hranol (3D, řez, pohled). Délka úseku pro výpis = nejdelší
// hrana kusu (dlouhá strana pokosu, jak ji truhlář řeže).
import type { Vec3 } from '../covering/frame.ts';
import type { PlanePolygon } from '../covering/polygon.ts';
import { convexOf } from '../cutout/plate.ts';
import type { Model } from '../model/types.ts';
import { ringPolygon } from '../profile/contour.ts';
import { profileContour, profileOrigin } from '../profile/profile.ts';
import type { ProfileDef } from '../profile/types.ts';
import { prism } from '../stair/prism.ts';
import { cabinetFrame, toPlan } from './frame.ts';
import { expandPath, PLANE_AXES, type ExpandedPath, type PartPlane } from './part-path.ts';
import { profilePartSolidId, type CabinetProfilePart } from './profile-part.ts';
import { mapSection, profileSection, wallPieces, withBulk } from './shape-section.ts';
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

export interface PartPiece {
  readonly start: Vec3[];
  readonly end: Vec3[];
}

/** Kus profilového dílce (mezi ostrými lomy dráhy) s rovinami konců a délkou. */
export interface PartSegment {
  readonly index: number;
  /** Rozvinutá délka na dlouhé straně (mm, výpis). */
  readonly length: number;
  /** Úhel pokosu na začátku a konci (°, 0 = kolmý řez). */
  readonly cuts: readonly [number, number];
  /** Kusy průřezu po tětivách: body začátku a konce v lokální soustavě skříně. */
  readonly pieces: readonly PartPiece[];
  /** Dutý profil: kusy stěny kolem dutiny (řez, 3D, IFC); `pieces` je jeho plný obal. Plný profil nemá. */
  readonly hollow?: readonly PartPiece[];
  /** Obrysy průřezu na začátku kusu: vnější a dutiny. */
  readonly section: readonly Vec3[][];
  /** Kus vede po oblouku nebo křivce (výpis „tvar dle výkresu“). */
  readonly curved: boolean;
  /** Krajní čáry kusu (nejmenší a největší x profilu) – obrys v půdorysu. */
  readonly rails: readonly [Vec3[], Vec3[]];
  /** Uzavřený prstenec bez lomu. */
  readonly ring: boolean;
}

/** Osy průřezu pro směr d: vpravo a nahoru (svislý úsek: vpravo = osa x skříně). */
function axes(d: Vec3): { r: Vec3; u: Vec3 } {
  const up = Math.abs(d.z) > 0.999 ? { x: 0, y: -1, z: 0 } : { x: 0, y: 0, z: 1 };
  const r = norm(cross(d, up));
  return { r, u: cross(r, d) };
}

/** Osy průřezu v rovině dráhy: nahoru = k divákovi roviny (půdorys = nahoru, čelo = dopředu). */
function planeAxes(d: Vec3, plane: PartPlane): { r: Vec3; u: Vec3 } {
  const n = PLANE_AXES[plane].n;
  if (Math.abs(dot(d, n)) > 0.999) return axes(d);
  const r = norm(cross(d, n));
  return { r, u: cross(r, d) };
}

type Q = { x: number; y: number };

/** Průřez profilu v osách dráhy (bod vložení v počátku, natočený o roll): plný obrys a průřez s dutinami. */
function sectionOf(part: CabinetProfilePart, p: ProfileDef): { local: Q[]; hollow: PlanePolygon | null } {
  const o = profileOrigin(p);
  const roll = ((part.roll ?? 0) * Math.PI) / 180;
  const place = (q: Q): Q => {
    const [x, y] = [q.x - o.x, q.y - o.y];
    return { x: x * Math.cos(roll) - y * Math.sin(roll), y: x * Math.sin(roll) + y * Math.cos(roll) };
  };
  const c = profileContour(p);
  return {
    local: ringPolygon(c).map(place),
    hollow: c.holes?.length ? mapSection(profileSection(c), place) : null,
  };
}

const deg = (a: Vec3, b: Vec3) =>
  Math.round(((Math.acos(Math.max(-1, Math.min(1, dot(a, b)))) * 180) / Math.PI / 2) * 10) / 10;

/** Tětiva i dráhy: délka po bodu průřezu, obrysy průřezu mezi rovinami konců a krajní body. */
function chordOf(
  part: CabinetProfilePart,
  e: ExpandedPath,
  dirs: readonly Vec3[],
  plane: (i: number) => Vec3,
) {
  const pt = (i: number) => e.pts[i % e.pts.length] as Vec3;
  const upright = { x: 0, y: 0, z: 1 };
  return (i: number) => {
    const d = dirs[i] as Vec3;
    // Šikmá noha má průřez i konce vodorovné; kuželová je u začátku dráhy v měřítku `taper`.
    const { r, u } = part.level ? axes(upright) : planeAxes(d, part.plane ?? 'plan');
    const thin = i === 0 ? (part.taper ?? 1) : 1;
    const [a, b, ma, mb] = [pt(i), pt(i + 1), plane(i), plane(i + 1)];
    const onto = (base: Vec3, m: Vec3, q: Q) => {
      if (part.level) return add(base, add(mul(r, q.x), mul(u, q.y)));
      const off = add(mul(r, q.x), mul(u, q.y));
      return add(add(base, off), mul(d, -dot(off, m) / dot(d, m)));
    };
    const start = (q: Q) => onto(a, ma, thin === 1 ? q : { x: q.x * thin, y: q.y * thin });
    return {
      len: (q: Q) => dot(sub(onto(b, mb, q), start(q)), d),
      cut: (polys: readonly Q[][]): PartPiece[] =>
        polys.map((poly) => ({
          start: poly.map(start),
          end: poly.map((q) => onto(b, mb, q)),
        })),
      rail: (q: Q, end: boolean) => (end ? onto(b, mb, q) : start(q)),
      arc: !!e.arc[i],
    };
  };
}

/** Od kolika tětiv dráhy se stěna trubky dělí hruběji (rovná noha má průřez přesný na 0,1 mm). */
const ROUGH_CHORDS = 12;

/** Kusy profilového dílce; kus nulové délky se vynechá. */
export function partSegments(part: CabinetProfilePart, p: ProfileDef): PartSegment[] {
  // Noha z AI má tvar ze šablony (custom-feet.ts).
  if (part.typeId) return [];
  const e = expandPath(part);
  const { local, hollow } = sectionOf(part, p);
  const n = e.pts.length;
  const nCh = e.closed ? n : n - 1;
  if (local.length < 3 || nCh < 1) return [];
  const pt = (i: number) => e.pts[i % n] as Vec3;
  const dirs = Array.from({ length: nCh }, (_, i) => norm(sub(pt(i + 1), pt(i))));
  const around = (i: number) => ({
    before: e.closed ? dirs[(i - 1 + nCh) % nCh] : dirs[i - 1],
    after: e.closed ? dirs[i % nCh] : dirs[i],
  });
  const plane = (i: number) => {
    const { before, after } = around(i);
    return norm(before && after ? add(before, after) : ((after ?? before) as Vec3));
  };
  // Šikmá noha: úhel vodorovného řezu od kolmého; dráha může jít i shora dolů (noha v zrcadle).
  const slant = part.level
    ? Math.round((Math.acos(Math.min(1, Math.abs((dirs[0] as Vec3).z))) * 1800) / Math.PI) / 10
    : 0;
  const cut = (i: number) => {
    if (part.level) return slant;
    const { before, after } = around(i);
    return before && after && e.joint[i % n] ? deg(before, after) : 0;
  };
  const xs = local.map((q) => q.x);
  const edgeQ = [local[xs.indexOf(Math.min(...xs))] as Q, local[xs.indexOf(Math.max(...xs))] as Q];
  const chord = chordOf(part, e, dirs, plane);
  const solid = convexOf(local);
  const walls = hollow ? wallPieces(hollow, nCh > ROUGH_CHORDS) : [];
  const rings = hollow ? [hollow.outer, ...hollow.holes].map((r) => [...r]) : [local];
  return groups(e.joint, nCh, e.closed).map((list, index) => {
    const ch = list.map(chord);
    const sum = (q: Q) => ch.reduce((acc, c) => acc + c.len(q), 0);
    const rail = (q: Q) => [...ch.map((c) => c.rail(q, false)), (ch.at(-1) as (typeof ch)[0]).rail(q, true)];
    const ring = e.closed && !e.joint.some(Boolean);
    return {
      index,
      length: Math.round(Math.max(...local.map(sum)) * 10) / 10,
      cuts: [cut(list[0] as number), cut((list.at(-1) as number) + 1)] as const,
      pieces: ch.flatMap((c) => c.cut(solid)),
      ...(hollow && { hollow: ch.flatMap((c) => c.cut(walls)) }),
      section: (ch[0] as (typeof ch)[0]).cut(rings).map((r) => r.start),
      curved: ch.some((c) => c.arc),
      rails: [rail(edgeQ[0] as Q), rail(edgeQ[1] as Q)] as const,
      ring,
    };
  });
}

/** Tětivy po kusech: nový kus začíná v bodě s lomem (uzavřená dráha bez lomu = jeden prstenec). */
function groups(joint: readonly boolean[], nCh: number, closed: boolean): number[][] {
  const first = closed ? Math.max(0, joint.findIndex(Boolean)) : 0;
  const out: number[][] = [];
  for (let k = 0; k < nCh; k++) {
    const i = (first + k) % nCh;
    if (!out.length || (k > 0 && joint[i])) out.push([]);
    (out.at(-1) as number[]).push(i);
  }
  return out;
}

/** Tělesa profilových dílců skříně (klíč `prof:<id>:<úsek>`, další kusy `#2`…). */
export function profilePartSolids(model: Model, c: Cabinet): CabinetSolid[] {
  const f = cabinetFrame(model, c);
  const toModel = (q: Vec3): Vec3 => ({ ...toPlan(f, q.x, q.y), z: f.z0 + q.z });
  return (c.profileParts ?? []).flatMap((part) => {
    const p = model.profiles[part.profileId];
    if (!p) return [];
    const materialId = part.materialId ?? c.roles[part.role]?.materialId ?? null;
    const facesOf = (pc: PartPiece) => prism(pc.start.map(toModel), pc.end.map(toModel));
    return partSegments(part, p).flatMap((s) => {
      const id = profilePartSolidId(part.id, s.index);
      const own = (s.hollow ?? s.pieces).map((pc, k) => ({
        faces: facesOf(pc),
        key: k ? `${id}#${k + 1}` : id,
        boardId: id,
        materialId,
        clipped: false,
      }));
      return s.hollow ? withBulk(own, s.pieces.map(facesOf)) : own;
    });
  });
}
