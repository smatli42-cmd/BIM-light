// Lamelový obklad skříně (atyp A3d, navrh-atyp-a3d kap. 2–3, STAV-nabytek-atyp A3d Rozhodl Code): lamely
// z profilu knihovny svisle, kolmo na dráhu, v rozteči po líci podkladu (filc drží rozteč, na vypouklé
// ploše se mezery vpředu otevřou, na vyduté zavírají). Hostitel: ohýbaná deska (vnější líc), líc rovné desky,
// nebo vlastní dráha. Lamely se neukládají po kusech – počet a polohy počítá jádro (geometry/slat-layout).
// Průřez: x profilu po dráze (střed obalu na poloze lamely), y ven od podkladu (spodek obalu na podkladu).
import type { Vec3 } from '../covering/frame.ts';
import type { PlanePolygon } from '../covering/polygon.ts';
import {
  offsetBulgePath,
  pathSegs,
  pathTotal,
  pointAtLength,
  bulgeSubPath,
  type BulgePath,
} from '../geometry/bulge-path.ts';
import { slatPositions, type SlatLayout } from '../geometry/slat-layout.ts';
import type { Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { ringPolygon } from '../profile/contour.ts';
import { profileContour } from '../profile/profile.ts';
import type { ProfileDef } from '../profile/types.ts';
import { bentPath, faceOffsets } from './bent-board.ts';
import { pathIn2D, type PartPathData } from './part-path.ts';
import { followPath, type PartPathFollow } from './path-follow.ts';
import { mapSection, profileSection } from './shape-section.ts';
import type { BoardRole, Cabinet } from './types.ts';

export type SlatHost =
  | { readonly kind: 'bent'; readonly id: string }
  | { readonly kind: 'board'; readonly id: string; readonly face: 'front' | 'back' }
  | ({ readonly kind: 'path'; readonly pathBlockId?: Id; readonly follow?: PartPathFollow } & Omit<
      PartPathData,
      'plane'
    >);

export const SLAT_HOST_KINDS = ['bent', 'board', 'path'] as const;
export const BACKING_KINDS = ['felt', 'board'] as const;

export interface SlatClad {
  /** Id v rámci skříně (l1, l2…). */
  readonly id: string;
  readonly name: string;
  /** Role pro materiál lamel (výchozí panel). */
  readonly role: BoardRole;
  readonly host: SlatHost;
  /** Průřez lamely z knihovny profilů (šablony lamela-27x13, lamela-40x20, pulkulata-30). */
  readonly profileId: Id;
  /** Spodek lamel od spodku skříně a délka lamely (mm). */
  readonly z: number;
  readonly height: number;
  /** Odsazení od začátku / konce dráhy (mm). */
  readonly from?: number;
  readonly to?: number;
  readonly layout: SlatLayout;
  /** Podklad (filc / deska) mezi hostitelem a lamelami; chybí = lamely přímo na hostiteli. */
  readonly backing?: {
    readonly kind: 'felt' | 'board';
    readonly thickness: number;
    readonly materialId?: Id | null;
  };
  /** Nákup: pruty délky stock, nebo panely width × length; chybí = jen počet lamel. */
  readonly supply?:
    | { readonly kind: 'slats'; readonly stock: number }
    | { readonly kind: 'panels'; readonly width: number; readonly length: number };
  /** Materiál lamel; chybí = podle role. */
  readonly materialId?: Id | null;
}

export const SLAT_PREFIX = 'slat:';
export const slatSolidId = (id: string, k: number | 'felt') => `${SLAT_PREFIX}${id}:${k}`;

export function nextSlatId(c: Cabinet): string {
  const used = new Set((c.slatClads ?? []).map((p) => p.id));
  let i = 1;
  while (used.has(`l${i}`)) i++;
  return `l${i}`;
}

/** Líc rovné desky jako dráha (lamely vpravo od směru = ven); vodorovná deska null. */
function boardFace(c: Cabinet, id: string, face: 'front' | 'back'): BulgePath | null {
  const b = c.boards.find((x) => x.id === id);
  if (!b || b.orientation === 'flat') return null;
  const t = b.thickness;
  const pts: Vec2[] =
    b.orientation === 'front'
      ? face === 'front'
        ? [
            { x: b.x, y: b.y },
            { x: b.x + b.length, y: b.y },
          ]
        : [
            { x: b.x + b.length, y: b.y + t },
            { x: b.x, y: b.y + t },
          ]
      : face === 'front'
        ? [
            { x: b.x, y: b.y + b.length },
            { x: b.x, y: b.y },
          ]
        : [
            { x: b.x + t, y: b.y },
            { x: b.x + t, y: b.y + b.length },
          ];
  return { points: pts, bulges: [0, 0], closed: false };
}

/** Líc hostitele v půdorysu (lamely vpravo od směru); null = hostitel chybí. */
export function slatHostPath(c: Cabinet, s: SlatClad): BulgePath | null {
  const h = s.host;
  if (h.kind === 'bent') {
    const b = c.bentBoards?.find((x) => x.id === h.id);
    return b ? offsetBulgePath(bentPath(c, b), faceOffsets(b).outer) : null;
  }
  if (h.kind === 'board') return boardFace(c, h.id, h.face);
  const f = h.follow && followPath(c, h.follow);
  if (f) return f;
  const p = pathIn2D(h);
  return p.points.length > 1 ? { points: p.points, bulges: p.bulges, closed: p.closed } : null;
}

export interface SlatSection {
  readonly ring: Vec2[];
  /** Dutý profil (jekl, trubka): průřez s dutinami; plný profil null. */
  readonly hollow: PlanePolygon | null;
  readonly width: number;
  readonly depth: number;
}

/** Průřez lamely: kruh obrysu profilu posunutý (x střed obalu, y od spodku obalu), dutý i s dutinami. */
export function slatSection(p: ProfileDef): SlatSection {
  const c = profileContour(p);
  const ring = ringPolygon(c);
  const xs = ring.map((q) => q.x);
  const ys = ring.map((q) => q.y);
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const cx = (x0 + x1) / 2;
  const place = (q: Vec2): Vec2 => ({ x: q.x - cx, y: q.y - y0 });
  const hollow = c.holes?.length ? mapSection(profileSection(c), place) : null;
  return { ring: ring.map(place), hollow, width: x1 - x0, depth: y1 - y0 };
}

/** Rozmístěný obklad: líc hostitele, líc podkladu (na něm rozteč), polohy, skutečná rozteč, hlášky. */
export interface SlatResult {
  readonly host: BulgePath;
  /** Líc podkladu (lamely na něm); bez podkladu = líc hostitele. */
  readonly lay: BulgePath;
  readonly positions: readonly number[];
  readonly pitch: number;
  readonly width: number;
  readonly depth: number;
  /** Délka podkladu po líci hostitele (mm, od from do to). */
  readonly backingLength: number;
  /** Nejmenší mezera mezi lamelami vpředu na vyduté ploše (mm); null = jen rovné / vypouklé. */
  readonly frontGap: number | null;
  readonly warnings: readonly string[];
}

/** Mezera vpředu mezi lamelami na vyduté ploše (oblouk se středem na straně lamel). */
function concaveGap(lay: BulgePath, pitch: number, w: number, depth: number): number | null {
  const gaps = pathSegs(lay)
    .filter((s) => s.arc && s.arc.sweep < 0)
    .map((s) => {
      const rp = (s.arc as { radius: number }).radius;
      const rf = rp - depth;
      if (rf <= 0) return -w;
      const ang = pitch / rp - 2 * Math.atan(w / 2 / rf);
      return ang * Math.hypot(rf, w / 2);
    });
  return gaps.length && pitch > 0 ? Math.round(Math.min(...gaps) * 10) / 10 : null;
}

export function slatLayoutOf(m: Model, c: Cabinet, s: SlatClad): SlatResult | null {
  const host = slatHostPath(c, s);
  const prof = m.profiles[s.profileId];
  if (!host || !prof) return null;
  const sec = slatSection(prof);
  const bt = s.backing?.thickness ?? 0;
  const lay = offsetBulgePath(host, -bt);
  const total = pathTotal(lay);
  const pl = slatPositions(total, sec.width, s.layout, s.from ?? 0, s.to ?? 0);
  const gap = concaveGap(lay, pl.pitch, sec.width, sec.depth);
  const warnings: string[] = [];
  if (!pl.positions.length) warnings.push('na dráhu se nevejde ani jedna lamela');
  if (gap !== null && gap <= 0.5) warnings.push('lamely se vpředu dotýkají (vydutý oblouk – zvětši rozteč)');
  const back = backingFace({ host, lay }, s);
  return {
    host,
    lay,
    positions: pl.positions,
    pitch: Math.round(pl.pitch * 100) / 100,
    width: sec.width,
    depth: sec.depth,
    backingLength: back ? pathTotal(back.a) : 0,
    frontGap: gap,
    warnings,
  };
}

/** Lamely v lokální soustavě skříně: pro každou polohu průřez (v půdorysu) ve výšce z…z + height. */
export function slatRings(r: SlatResult, ring: readonly Vec2[]): Vec2[][] {
  return r.positions.map((pos) => {
    const { p, t } = pointAtLength(r.lay, pos);
    const n = { x: t.y, y: -t.x };
    return ring.map((q) => ({ x: p.x + t.x * q.x + n.x * q.y, y: p.y + t.y * q.x + n.y * q.y }));
  });
}

/** Pás podkladu (líc hostitele → líc podkladu) od from do to; null = bez podkladu. */
export function backingBand(r: SlatResult, s: SlatClad): { a: BulgePath; b: BulgePath } | null {
  if (!s.backing || s.backing.thickness <= 0) return null;
  return backingFace(r, s);
}

/** Podklad od from do to měřeno po jeho líci jako lamely (na oblouku má líc hostitele jinou délku). */
function backingFace(
  r: Pick<SlatResult, 'host' | 'lay'>,
  s: SlatClad,
): { a: BulgePath; b: BulgePath } | null {
  const [from, to, t] = [s.from ?? 0, s.to ?? 0, s.backing?.thickness ?? 0];
  if (!from && !to) return { a: r.host, b: r.lay };
  const b = bulgeSubPath(r.lay, from, pathTotal(r.lay) - to);
  return b.points.length > 1 ? { a: offsetBulgePath(b, t), b } : null;
}

/** Nákup: pruty (kolik lamel z prutu) nebo panely (kolik dílů výšky obkladu z panelu). */
export function slatSupply(r: SlatResult, s: SlatClad): string {
  const sup = s.supply;
  if (!sup) return '';
  if (sup.kind === 'slats') {
    const per = Math.floor(sup.stock / s.height);
    return per > 0 ? `pruty ${sup.stock}: ${Math.ceil(r.positions.length / per)} ks` : '';
  }
  const pieces = Math.ceil(r.backingLength / sup.width - 1e-9);
  const per = Math.floor(sup.length / s.height);
  if (per < 1 || pieces < 1) return '';
  const rest = sup.length - per * s.height;
  const warn =
    rest >= 300 && rest >= sup.length * 0.2 ? `; zbytek panelu ${rest} mm (velký, zvaž jinou délku)` : '';
  return `panely ${sup.width} × ${sup.length}: ${Math.ceil(pieces / per)} ks (${dily(pieces)} ${sup.width} × ${s.height}, ${dily(per)} z panelu${warn})`;
}

/** Česky „1 díl“, „2–4 díly“, „5 dílů“. */
export const dily = (n: number): string => `${n} ${n === 1 ? 'díl' : n >= 2 && n <= 4 ? 'díly' : 'dílů'}`;

/** Hlášky lamelových obkladů skříně. */
export function slatWarnings(m: Model, c: Cabinet): string[] {
  return (c.slatClads ?? []).flatMap((s) => {
    const r = slatLayoutOf(m, c, s);
    if (!r) return [`${s.name}: hostitel nebo profil chybí`];
    return r.warnings.map((w) => `${s.name}: ${w}`);
  });
}

export const isPathPartId = (id: string) => id.startsWith(SLAT_PREFIX) || id.startsWith('bent:');

/** Bod v lokální soustavě skříně ve výšce z. */
export const at3 = (q: Vec2, z: number): Vec3 => ({ x: q.x, y: q.y, z });
