// Dráha profilového dílce v rovině (atyp A3b rozšíření, STAV-nabytek-atyp A3b Rozhodl Code 10–13): body
// v lokální soustavě skříně a vyboulení úseků `arcs` (oblouk, tan(úhel/4), kladné = proti směru hodin při
// pohledu na rovinu). Rovina dráhy: půdorys (pohled shora), čelo (zepředu), levý / pravý bok (zvenku).
// Volná křivka Editoru 2D je uložená jako křivka z oblouků (ED3), takže dráha nese jen úsečky a oblouky.
// Pro tělesa se oblouk rozloží na tětivy po nejvýš 3° (odchylka od oblouku R 500 pod 0,2 mm).
import type { Vec3 } from '../covering/frame.ts';
import type { Vec2 } from '../geometry/index.ts';
import { cabinetBox } from './frame.ts';
import type { Cabinet } from './types.ts';

export const PART_PLANES = ['plan', 'front', 'left', 'right'] as const;
export type PartPlane = (typeof PART_PLANES)[number];

/** Osy roviny: u doprava, v nahoru (v pohledu na rovinu), n k divákovi; u × v = n. */
interface PlaneAxes {
  readonly u: Vec3;
  readonly v: Vec3;
  readonly n: Vec3;
}

export const PLANE_AXES: Readonly<Record<PartPlane, PlaneAxes>> = {
  plan: { u: { x: 1, y: 0, z: 0 }, v: { x: 0, y: 1, z: 0 }, n: { x: 0, y: 0, z: 1 } },
  front: { u: { x: 1, y: 0, z: 0 }, v: { x: 0, y: 0, z: 1 }, n: { x: 0, y: -1, z: 0 } },
  left: { u: { x: 0, y: -1, z: 0 }, v: { x: 0, y: 0, z: 1 }, n: { x: -1, y: 0, z: 0 } },
  right: { u: { x: 0, y: 1, z: 0 }, v: { x: 0, y: 0, z: 1 }, n: { x: 1, y: 0, z: 0 } },
};

export const PLANE_NAMES: Readonly<Record<PartPlane, string>> = {
  plan: 'půdorys',
  front: 'čelo',
  left: 'levý bok',
  right: 'pravý bok',
};

/** Dráha profilového dílce (část CabinetProfilePart). */
export interface PartPathData {
  readonly path: readonly Vec3[];
  /** Vyboulení úseku i (z bodu i do i+1, u uzavřené i z posledního do prvního); null / chybí = úsečka. */
  readonly arcs?: readonly (number | null)[];
  /** Uzavřená dráha (poslední bod navazuje na první). */
  readonly closed?: boolean;
  /** Rovina oblouků a natočení profilu; chybí = půdorys. */
  readonly plane?: PartPlane;
}

const dot = (a: Vec3, b: Vec3) => a.x * b.x + a.y * b.y + a.z * b.z;

/** Bod dráhy v rovině (mm roviny) a jeho vzdálenost od roviny. */
export function toPlane(plane: PartPlane, p: Vec3): { x: number; y: number; off: number } {
  const a = PLANE_AXES[plane];
  return { x: dot(p, a.u), y: dot(p, a.v), off: dot(p, a.n) };
}

/** Bod roviny zpět do lokální soustavy skříně. */
export function fromPlane(plane: PartPlane, q: Vec2, off: number): Vec3 {
  const { u, v, n } = PLANE_AXES[plane];
  const at = (k: 'x' | 'y' | 'z') => u[k] * q.x + v[k] * q.y + n[k] * off;
  return { x: at('x'), y: at('y'), z: at('z') };
}

/** Dráha v rovině: body, vyboulení, uzavřenost a poloha roviny (z prvního bodu). */
export function pathIn2D(d: PartPathData): {
  points: Vec2[];
  bulges: number[];
  closed: boolean;
  off: number;
} {
  const plane = d.plane ?? 'plan';
  const pts = d.path.map((p) => toPlane(plane, p));
  return {
    points: pts.map((p) => ({ x: p.x, y: p.y })),
    bulges: pts.map((_, i) => d.arcs?.[i] ?? 0),
    closed: !!d.closed,
    off: pts[0]?.off ?? 0,
  };
}

/** Výchozí poloha roviny: půdorys z, čelo líc čela, boky líc boku. */
export function planeOffset(c: Cabinet, plane: PartPlane, z = 0): number {
  const k = cabinetBox(c);
  if (plane === 'plan') return z;
  if (plane === 'front') return -k.y;
  return plane === 'left' ? -k.x : k.x + k.dx;
}

/** Výchozí dráha po změně roviny: vodorovná čára po čele, po boku zepředu dozadu, v půdorysu po čele. */
export function starterPath(c: Cabinet, plane: PartPlane): Vec3[] {
  const k = cabinetBox(c);
  const zm = k.z + k.dz / 2;
  if (plane === 'plan')
    return [
      { x: k.x, y: k.y, z: 0 },
      { x: k.x + k.dx, y: k.y, z: 0 },
    ];
  if (plane === 'front')
    return [
      { x: k.x, y: k.y, z: zm },
      { x: k.x + k.dx, y: k.y, z: zm },
    ];
  const x = plane === 'left' ? k.x : k.x + k.dx;
  const ys = plane === 'left' ? [k.y + k.dy, k.y] : [k.y, k.y + k.dy];
  return ys.map((y) => ({ x, y, z: zm }));
}

/** Rozložená dráha: body (tětivy oblouků), lom = hranice kusu lišty, oblouk = tětiva z oblouku. */
export interface ExpandedPath {
  readonly pts: readonly Vec3[];
  /** Pro každý bod: kus lišty tu končí / začíná (ostrý lom nad 1°, konce otevřené dráhy). */
  readonly joint: readonly boolean[];
  /** Pro každou tětivu (z bodu i do i+1): leží na oblouku. */
  readonly arc: readonly boolean[];
  readonly closed: boolean;
}

const STEP = (3 * Math.PI) / 180;
const SHARP = (1 * Math.PI) / 180;

/** Body oblouku z a do b s vyboulením k (bez a, s b); 2D. */
function arcPoints(a: Vec2, b: Vec2, k: number): Vec2[] {
  const th = 4 * Math.atan(k);
  const [dx, dy] = [b.x - a.x, b.y - a.y];
  const len = Math.hypot(dx, dy);
  const h = len / 2 / Math.tan(th / 2);
  const c = { x: (a.x + b.x) / 2 - (dy / len) * h, y: (a.y + b.y) / 2 + (dx / len) * h };
  const r = Math.hypot(a.x - c.x, a.y - c.y);
  const a0 = Math.atan2(a.y - c.y, a.x - c.x);
  const n = Math.min(180, Math.max(2, Math.ceil(Math.abs(th) / STEP)));
  return Array.from({ length: n }, (_, i) => {
    if (i === n - 1) return b;
    const t = a0 + (th * (i + 1)) / n;
    return { x: c.x + r * Math.cos(t), y: c.y + r * Math.sin(t) };
  });
}

/** Tečna úseku na začátku (at = 0) nebo konci (at = 1) v rovině. */
function tangent(a: Vec2, b: Vec2, k: number, at: 0 | 1): number {
  const base = Math.atan2(b.y - a.y, b.x - a.x);
  const half = 2 * Math.atan(k);
  return at === 0 ? base - half : base + half;
}

const angleDiff = (a: number, b: number) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));

/** Dráha rozložená na tětivy; prázdná = méně než dva různé body. */
export function expandPath(d: PartPathData): ExpandedPath {
  const plane = d.plane ?? 'plan';
  const raw = d.path.map((p, i) => ({ p, q: toPlane(plane, p), k: d.arcs?.[i] ?? 0 }));
  const near = (a: Vec3, b: Vec3) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z) <= 0.1;
  // Ze zdvojeného bodu platí poslední: nese oblouk úseku, který z něj vede.
  const own = raw.filter((r, i) => i === raw.length - 1 || !near(r.p, (raw[i + 1] as (typeof raw)[0]).p));
  // Svislá dráha (sloupek stolu) má v rovině konce v jednom bodě: oblouk z nich nejde, je to úsečka (RD-55).
  const pts0 = own.map((r, i) => {
    const { q } = own[(i + 1) % own.length] as (typeof raw)[0];
    return Math.hypot(q.x - r.q.x, q.y - r.q.y) > 1e-6 ? r : { ...r, k: 0 };
  });
  if (d.closed && pts0.length > 2 && near((pts0[0] as (typeof raw)[0]).p, (pts0.at(-1) as (typeof raw)[0]).p))
    pts0.pop();
  // Uzavřená: aspoň tři body, se dvěma jen s obloukem (dva půloblouky = kruh).
  const closed =
    !!d.closed && (pts0.length > 2 || (pts0.length === 2 && pts0.some((r) => Math.abs(r.k) > 1e-9)));
  const nSeg = closed ? pts0.length : pts0.length - 1;
  if (nSeg < 1) return { pts: [], joint: [], arc: [], closed };
  const tan = Array.from({ length: nSeg }, (_, i) => {
    const [a, b] = [pts0[i] as (typeof raw)[0], pts0[(i + 1) % pts0.length] as (typeof raw)[0]];
    return { t0: tangent(a.q, b.q, a.k, 0), t1: tangent(a.q, b.q, a.k, 1), k: a.k, a, b };
  });
  const pts: Vec3[] = [(pts0[0] as (typeof raw)[0]).p];
  const joint: boolean[] = [];
  const arc: boolean[] = [];
  const sharp = (i: number) => {
    const [before, after] = [tan[(i - 1 + nSeg) % nSeg], tan[i]];
    if (!closed && (i === 0 || i === nSeg)) return true;
    return !!before && !!after && angleDiff(before.t1, after.t0) > SHARP;
  };
  joint.push(sharp(0));
  tan.forEach((s, i) => {
    const off = (t: number) => s.a.q.off + (s.b.q.off - s.a.q.off) * t;
    if (Math.abs(s.k) < 1e-9) {
      pts.push(s.b.p);
      arc.push(false);
    } else {
      const list = arcPoints(s.a.q, s.b.q, s.k);
      list.forEach((q, j) => {
        pts.push(j === list.length - 1 ? s.b.p : fromPlane(plane, q, off((j + 1) / list.length)));
        arc.push(true);
        if (j < list.length - 1) joint.push(false);
      });
    }
    joint.push(i + 1 === nSeg ? (closed ? false : true) : sharp(i + 1));
  });
  // Uzavřená: poslední bod = první (bez opakování), lom v prvním bodě nese joint[0].
  if (closed) {
    pts.pop();
    joint.pop();
  }
  return { pts, joint, arc, closed };
}

/** Dráha z oblouků (true = některý úsek je oblouk). */
export const hasArcs = (d: PartPathData) => !!d.arcs?.some((k) => k && Math.abs(k) > 1e-9);
