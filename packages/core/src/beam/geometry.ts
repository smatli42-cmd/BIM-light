// Geometrie trámu (S4a): absolutní osa, místní soustava průřezu a těleso (kvádr podél osy). Ze stejného
// tělesa se počítá půdorys, řez, pohled, 3D, IFC i výkaz (základ 4 – nic se neukládá jako kresba).
// Místní soustava: a = osa (začátek → konec), h = „nahoru“ průřezu (svislá rovina osy, u svislého trámu
// sever), l = levý bok při pohledu od začátku ke konci; natočení otočí h a l kolem osy (pravidlo pravé ruky).
import type { Vec3 } from '../covering/frame.ts';
import type { Vec2 } from '../geometry/index.ts';
import type { Model } from '../model/types.ts';
import type { Beam, BeamType } from './types.ts';
import { densityOf, profileParts, type ProfilePart } from './profile.ts';
import { boxFaces, cutFaces, endPlane, modelPlanes } from './end-cut.ts';
import { add3, clipPoly, convexVolume, cross3, dot3, len3, mul3, norm3, sub3 } from './vec3.ts';

export const beamVec = { sub: sub3, add: add3, mul: mul3, dot: dot3, cross: cross3, len: len3, norm: norm3 };

/** Rozměry průřezu: z typu, neznámý typ = 100 × 100 (chyba v datech se neprojeví pádem kresby). */
export function beamSection(model: Model, b: Beam): { width: number; height: number; type?: BeamType } {
  const t = model.beamTypes[b.typeId];
  return t ? { width: t.width, height: t.height, type: t } : { width: 100, height: 100 };
}

/** Absolutní body osy (z nad ±0,000). */
export function beamAxis(model: Model, b: Beam): { a: Vec3; b: Vec3 } {
  const e = model.storeys[b.storeyId]?.elevation ?? 0;
  return {
    a: { x: b.start.x, y: b.start.y, z: b.start.z + e },
    b: { x: b.end.x, y: b.end.y, z: b.end.z + e },
  };
}

export const beamLength = (b: Pick<Beam, 'start' | 'end'>): number =>
  Math.hypot(b.end.x - b.start.x, b.end.y - b.start.y, b.end.z - b.start.z);

/** Sklon osy od vodorovné (°, 90 = svislý sloupek). */
export function beamSlope(b: Pick<Beam, 'start' | 'end'>): number {
  const run = Math.hypot(b.end.x - b.start.x, b.end.y - b.start.y);
  return (Math.atan2(Math.abs(b.end.z - b.start.z), run) * 180) / Math.PI;
}

export interface BeamFrame {
  readonly a: Vec3;
  readonly up: Vec3;
  readonly left: Vec3;
}

/** Je osa svislá (sloupek)? Průřez pak drží natočení od osy Y, ne od svislice. */
const isUpright = (a: Vec3): boolean => Math.abs(a.z) > 0.9999;

/** Místní soustava průřezu (jednotkové vektory). */
export function beamFrame(start: Vec3, end: Vec3, rotationDeg: number): BeamFrame {
  const a = norm3(sub3(end, start));
  const world = isUpright(a) ? { x: 0, y: 1, z: 0 } : { x: 0, y: 0, z: 1 };
  const up0 = norm3(sub3(world, mul3(a, dot3(world, a))));
  const t = (rotationDeg * Math.PI) / 180;
  const up = norm3(add3(mul3(up0, Math.cos(t)), mul3(cross3(a, up0), Math.sin(t))));
  return { a, up, left: cross3(up, a) };
}

/**
 * Natočení průřezu trámu po otočení nebo zrcadlení půdorysu: `map` převede směr v půdorysu. Šikmý a vodorovný
 * trám se otočí osou, u zrcadlení se natočení obrátí; svislý sloupek nese směr jen v natočení (RD-80).
 */
export function turnedRotation(b: Beam, map: (d: Vec2) => Vec2, mirrored: boolean): number {
  const f = beamFrame(b.start, b.end, b.rotation);
  if (!isUpright(f.a)) return mirrored ? -b.rotation : b.rotation;
  const up = map(f.up);
  const deg = (Math.atan2(up.y, up.x) * 180) / Math.PI - 90;
  const turn = Math.round((f.a.z > 0 ? deg : -deg) * 1e6) / 1e6;
  return turn <= -180 ? turn + 360 : turn + 0;
}

/** Rozsah průřezu v soustavě (l, h) podle zarovnání k ose. */
function sectionRange(b: Beam, w: number, h: number) {
  const hr = b.vAlign === 'top' ? [-h, 0] : b.vAlign === 'bottom' ? [0, h] : [-h / 2, h / 2];
  const lr = b.hAlign === 'left' ? [-w, 0] : b.hAlign === 'right' ? [0, w] : [-w / 2, w / 2];
  return { l0: lr[0] as number, l1: lr[1] as number, h0: hr[0] as number, h1: hr[1] as number };
}

/** Rohy průřezu v pořadí proti směru hodin (pohled proti ose). */
function ring(p: Vec3, f: BeamFrame, r: ReturnType<typeof sectionRange>): Vec3[] {
  const at = (l: number, h: number) => add3(add3(p, mul3(f.left, l)), mul3(f.up, h));
  return [at(r.l0, r.h0), at(r.l1, r.h0), at(r.l1, r.h1), at(r.l0, r.h1)];
}

export interface BeamSolid {
  /** Rohy průřezu na začátku a na konci osy (4 + 4) – bez zakončení. */
  readonly startRing: readonly Vec3[];
  readonly endRing: readonly Vec3[];
  /** Stěny tělesa po zakončení konců (konvexní mnohoúhelníky). */
  readonly faces: readonly (readonly Vec3[])[];
  readonly frame: BeamFrame;
  readonly axis: { readonly a: Vec3; readonly b: Vec3 };
}

/** Kvádr trámu bez zakončení (pro řez „k prvku“ jiného trámu, automatické spoje). */
export function squareBox(model: Model, b: Beam, ext = 0): Vec3[][] {
  const axis = beamAxis(model, b);
  const { width, height } = beamSection(model, b);
  const f = beamFrame(axis.a, axis.b, b.rotation);
  const r = sectionRange(b, width, height);
  const e = mul3(f.a, ext);
  return boxFaces(ring(sub3(axis.a, e), f, r), ring(add3(axis.b, e), f, r));
}

/** Roviny líců prvku (trám bez zakončení, deska) pro „k prvku“ a nástroj Spojit. */
export const elementPlanes = (model: Model, id: string) => modelPlanes(model, (o) => squareBox(model, o))(id);

/** Rovina řezu konce trámu (bod, kde osa protne řez, a normála ven). */
export function beamEndPlane(model: Model, b: Beam, end: 'start' | 'end') {
  const axis = beamAxis(model, b);
  const frame = beamFrame(axis.a, axis.b, b.rotation);
  const planesOf = modelPlanes(model, (o) => squareBox(model, o));
  return endPlane(b, end, end === 'start' ? axis.a : axis.b, frame, planesOf, model);
}

/** Rozsah části profilu (x od pravého boku k levému = osa X profilu IFC, y od spodu) v soustavě (l, h). */
function partRange(r: ReturnType<typeof sectionRange>, part: ProfilePart) {
  const [x0, y0, x1, y1] = part;
  return { l0: r.l0 + x0, l1: r.l0 + x1, h0: r.h0 + y0, h1: r.h0 + y1 };
}

/**
 * Těleso trámu: obalový kvádr průřezu zakončený rovinami konců; s `part` jen konvexní část profilu (jekl,
 * I, U, L – beam/profile.ts), zakončená stejnými rovinami.
 */
export function beamSolid(model: Model, b: Beam, part?: ProfilePart): BeamSolid {
  const axis = beamAxis(model, b);
  const { width, height } = beamSection(model, b);
  const frame = beamFrame(axis.a, axis.b, b.rotation);
  const full = sectionRange(b, width, height);
  const r = part ? partRange(full, part) : full;
  const [startRing, endRing] = [ring(axis.a, frame, r), ring(axis.b, frame, r)];
  if ((!b.startCut || b.startCut.kind === 'square') && (!b.endCut || b.endCut.kind === 'square'))
    return { startRing, endRing, faces: boxFaces(startRing, endRing), frame, axis };
  const planesOf = modelPlanes(model, (o) => squareBox(model, o));
  const planes = [
    endPlane(b, 'start', axis.a, frame, planesOf, model),
    endPlane(b, 'end', axis.b, frame, planesOf, model),
  ];
  // Kvádr prodloužený za konce tak, aby ho rovina řezu (i šikmá nebo k prvku dál) celý protnula.
  const reach = planes.map((pl, i) => {
    const p0 = i ? axis.b : axis.a;
    return len3(sub3(pl.p, p0)) + Math.max(width, height) * 20;
  });
  const ext = (i: number) => mul3(frame.a, reach[i] as number);
  const box = boxFaces(ring(sub3(axis.a, ext(0)), frame, r), ring(add3(axis.b, ext(1)), frame, r));
  return { startRing, endRing, faces: cutFaces(box, planes), frame, axis };
}

/** Stěny tělesa (po zakončení konců). */
export const beamFaces = (s: BeamSolid): Vec3[][] => s.faces.map((f) => [...f]);

/** Trojúhelníky tělesa (3D). */
export function beamTriangles(s: BeamSolid): [Vec3, Vec3, Vec3][] {
  return s.faces.flatMap((f) => f.slice(1, -1).map((q, i) => [f[0], q, f[i + 2]] as [Vec3, Vec3, Vec3]));
}

/** Vrcholy části tělesa v průniku poloprostorů fn ≥ 0 (konvexní těleso → stačí oříznout stěny). */
export function clippedPoints(s: BeamSolid, fns: readonly ((p: Vec3) => number)[]): Vec3[] {
  return s.faces.flatMap((f) =>
    fns.reduce<Vec3[]>((poly, fn) => (poly.length ? clipPoly(poly, fn) : poly), [...f]),
  );
}

const cr = (o: Vec2, a: Vec2, b: Vec2) => (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x);

/** Leží všechny body uvnitř obalu (do 0,01 mm)? */
const holds = (hull: readonly Vec2[], pts: readonly Vec2[]): boolean =>
  hull.every((a, i) => {
    const b = hull[(i + 1) % hull.length] as Vec2;
    const slack = -0.01 * Math.hypot(b.x - a.x, b.y - a.y);
    return pts.every((p) => cr(a, b, p) >= slack);
  });

/**
 * Konvexní obal bodů v rovině (proti směru hodin). Body na téže svislici se šumem výpočtu se někdy seřadí tak,
 * že obal ztratí roh – potom se spočítá znovu z bodů zaokrouhlených na nanometry (RD-113).
 */
export function hull2(pts: readonly Vec2[]): Vec2[] {
  const out = chain(pts);
  if (pts.length < 3 || (out.length && holds(out, pts))) return out;
  const nm = (v: number) => Math.round(v * 1e6) / 1e6;
  return chain(pts.map((p) => ({ x: nm(p.x), y: nm(p.y) })));
}

/** Andrewův algoritmus (monotónní řetězec). */
function chain(pts: readonly Vec2[]): Vec2[] {
  const ps = [...pts].sort((p, q) => p.x - q.x || p.y - q.y);
  if (ps.length < 3) return ps;
  const half = (list: readonly Vec2[]) => {
    const h: Vec2[] = [];
    for (const p of list) {
      while (h.length >= 2 && cr(h[h.length - 2] as Vec2, h[h.length - 1] as Vec2, p) <= 1e-9) h.pop();
      h.push(p);
    }
    h.pop();
    return h;
  };
  const out = [...half(ps), ...half([...ps].reverse())];
  return out.length >= 3 ? out : [];
}

/** Tělesa částí profilu (obdélník = jedno těleso). */
export function beamPartSolids(model: Model, b: Beam): BeamSolid[] {
  const { width, height, type } = beamSection(model, b);
  const parts = profileParts(type?.profile, width, height);
  return parts.length === 1 ? [beamSolid(model, b)] : parts.map((p) => beamSolid(model, b, p));
}

/** Objem trámu (mm³) z těles částí profilu po zakončení konců (kolmé řezy = plocha průřezu × délka osy). */
export function beamVolume(model: Model, b: Beam): number {
  return beamPartSolids(model, b).reduce((s, x) => s + convexVolume(x.faces), 0);
}

/** Hmotnost trámu (kg) z objemu a objemové hmotnosti materiálu (beam/profile.ts). */
export function beamMass(model: Model, b: Beam): number {
  const m = model.materials[beamSection(model, b).type?.materialId ?? ''];
  return (beamVolume(model, b) / 1e9) * densityOf(m);
}

/** Délka řeziva (mm): rozsah tělesa podél osy (nejdelší hrana po zakončení konců). */
export function beamCutLength(model: Model, b: Beam): number {
  const s = beamSolid(model, b);
  const t = s.faces.flat().map((p) => dot3(sub3(p, s.axis.a), s.frame.a));
  return t.length ? Math.max(...t) - Math.min(...t) : beamLength(b);
}
