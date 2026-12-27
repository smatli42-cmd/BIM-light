// Kresba grafiky na tělese desky (atyp A6): nálepka `Decal` drží plochy v soustavě kresby a cestu do prostoru. 3D z ní
// skládá barevné plošky, výkres obrysy; pohyb dvířek a překlopený výkres jen vymění cestu.
import { pointsOf, type Art, type ArtShape } from '../asset/index.ts';
import type { Vec3 } from '../covering/frame.ts';
import { triangulateShape } from '../geometry/triangulate-rings.ts';
import type { Vec2 } from '../geometry/index.ts';
import type { Model } from '../model/types.ts';
import { FITTING_PREFIX } from './fittings.ts';
import { cabinetFrame, toPlan } from './frame.ts';
import { graphicLift } from './graphic-lift.ts';
import { TECHNIQUES } from './graphic-types.ts';
import {
  artToFace,
  boardFace,
  graphicDepth,
  graphicPicture,
  graphicsOf,
  inkOf,
  onFacePoint,
  type GraphicFitting,
} from './graphic.ts';
import { FURNITURE_FALLBACK_COLOR } from '../item/role-color.ts';
import type { CabinetSolid } from './solids.ts';
import type { Cabinet } from './types.ts';

export interface Decal {
  /** Id výběru kování `fit:<id>`. */
  readonly id: string;
  readonly art: Art;
  /** Barvy ploch kresby v jejich pořadí. */
  readonly inks: readonly string[];
  /** Obrázek PNG přes celý obdélník kresby (data URL). */
  readonly image: string | null;
  /** Nalepená písmena: o kolik vystupují z desky. */
  readonly raised: number;
  /** Bod kresby v souřadnicích modelu, `out` mm před plochou. */
  readonly at: (p: Vec2, out: number) => Vec3;
  /** Kam plocha míří. */
  readonly out: Vec3;
}

const ring = (w: number, h: number) => [0, 0, w, 0, w, h, 0, h];

/** Chybějící nebo poškozený soubor: rámeček s křížkem (základ 35). */
function crossed(w: number, h: number): Art {
  const t = Math.min(w, h) * 0.04;
  const l = Math.hypot(w, h);
  const [nx, ny] = [(h / l) * (t / 2), (w / l) * (t / 2)];
  const bar = (up: boolean): ArtShape => {
    const [y0, y1, s] = up ? [0, h, 1] : [h, 0, -1];
    const [a, b] = [ny, nx * s];
    return { color: BROKEN, rings: [[b, y0 - a, w + b, y1 - a, w - b, y1 + a, -b, y0 + a]] };
  };
  const inner = [t, t, w - t, t, w - t, h - t, t, h - t];
  return {
    width: w,
    height: h,
    shapes: [{ color: BROKEN, rings: [ring(w, h), inner] }, bar(true), bar(false)],
  };
}
const BROKEN = '#c0392b';

const frames = new Map<string, Art>();
function plain(w: number, h: number, broken: boolean): Art {
  const key = `${w}|${h}|${broken}`;
  let a = frames.get(key);
  if (!a) {
    a = broken ? crossed(w, h) : { width: w, height: h, shapes: [{ color: '#ffffff', rings: [ring(w, h)] }] };
    if (frames.size > 200) frames.clear();
    frames.set(key, a);
  }
  return a;
}

export function cabinetDecals(m: Model, c: Cabinet): Map<string, Decal[]> {
  const out = new Map<string, Decal[]>();
  const all = graphicsOf(c);
  if (!all.length) return out;
  const f = cabinetFrame(m, c);
  const model = (p: Vec3): Vec3 => ({ ...toPlan(f, p.x, p.y), z: f.z0 + p.z });
  for (const { f: x, b } of all) {
    const { graphic: g } = x;
    const face = boardFace(b, x.side);
    const p = graphicPicture(m, g.source);
    const broken = !p.art && !p.png;
    const art = p.art ?? plain(g.width, g.height, broken);
    const to = artToFace(face, g, art);
    const rect = [0, art.width].flatMap((u) =>
      [0, art.height].map((w) => onFacePoint(face, to({ x: u, y: w }))),
    );
    const lift = graphicLift(m, c, b, x.side, rect);
    const material = (b.materialId ?? c.roles[b.role]?.materialId) || '';
    const body = m.materials[material]?.color ?? FURNITURE_FALLBACK_COLOR;
    const zero = model({ x: 0, y: 0, z: 0 });
    const tip = model(face.out);
    const decal: Decal = {
      ...{ id: FITTING_PREFIX + x.id, art, image: p.png?.data ?? null },
      inks: art.shapes.map((s) => (broken || p.png ? s.color : inkOf(g, s.color, body))),
      raised: g.technique === 'lettering' && TECHNIQUES[g.technique].depth ? graphicDepth(g) : 0,
      at: (q, o) => model(onFacePoint(face, to(q), o + lift)),
      out: { x: tip.x - zero.x, y: tip.y - zero.y, z: tip.z - zero.z },
    };
    out.set(b.id, [...(out.get(b.id) ?? []), decal]);
  }
  return out;
}

/** Nálepky přidané na první těleso své desky; bez grafiky beze změny. */
export function withDecals(m: Model, c: Cabinet, solids: readonly CabinetSolid[]): CabinetSolid[] {
  const by = cabinetDecals(m, c);
  if (!by.size) return [...solids];
  return solids.map((s) => {
    const decals = by.get(s.boardId);
    if (!decals) return s;
    by.delete(s.boardId);
    return { ...s, decals };
  });
}

/** Nálepka po pohybu desky (otevřená dvířka, překlopený výkres). */
export function movedDecal(d: Decal, mv: (p: Vec3) => Vec3): Decal {
  const [zero, tip] = [mv({ x: 0, y: 0, z: 0 }), mv(d.out)];
  return {
    ...d,
    at: (p, o) => mv(d.at(p, o)),
    out: { x: tip.x - zero.x, y: tip.y - zero.y, z: tip.z - zero.z },
  };
}

/** Obrysy pro výkres, každý uzavřený návratem do prvního bodu. */
export function decalOutlines(d: Decal): Vec3[][] {
  return d.art.shapes.flatMap((s) =>
    s.rings.map((r) => {
      const ps = pointsOf(r);
      return [...ps, ps[0] as Vec2].map((p) => d.at(p, d.raised));
    }),
  );
}

const triangles = new WeakMap<ArtShape, readonly Vec2[]>();
/** Trojúhelníky plochy v soustavě kresby (jednou pro stejnou kresbu). */
function trianglesOf(s: ArtShape): readonly Vec2[] {
  let t = triangles.get(s);
  if (!t) {
    const rings = s.rings.map(pointsOf);
    const all = rings.flat();
    t = triangulateShape(rings[0] ?? [], rings.slice(1)).flatMap((i) => {
      const [a, b, c] = i.map((k) => all[k] as Vec2) as [Vec2, Vec2, Vec2];
      const left = (b.x - a.x) * (c.y - a.y) - (c.x - a.x) * (b.y - a.y) > 0;
      return left ? [a, b, c] : [a, c, b];
    });
    triangles.set(s, t);
  }
  return t;
}

/** Odstup potisku od desky (mm), aby v 3D neprosvítala. */
const LIFT = 0.3;

export interface DecalMesh {
  readonly color: string;
  /** Trojúhelníky lícem ven. */
  readonly points: readonly Vec3[];
  /** Souřadnice obrázku (0–1) ke každému bodu. */
  readonly uv?: readonly number[];
  readonly image?: string;
}

/** Boky nalepených písmen od desky k líci. */
function sides(d: Decal, s: ArtShape): Vec3[] {
  return s.rings.flatMap((r, i) => {
    const ps = pointsOf(r);
    const area = ps.reduce((t, p, k) => {
      const q = ps[(k + 1) % ps.length] as Vec2;
      return t + p.x * q.y - q.x * p.y;
    }, 0);
    // Vnější obrys proti směru hodin, díra po směru – bok pak míří od plochy písmene.
    const run = area > 0 === (i === 0) ? ps : [...ps].reverse();
    return run.flatMap((a, k) => {
      const b = run[(k + 1) % run.length] as Vec2;
      const [a0, b0, a1, b1] = [d.at(a, 0), d.at(b, 0), d.at(a, d.raised), d.at(b, d.raised)];
      return [a0, b0, b1, a0, b1, a1];
    });
  });
}

/** Plochy nálepky pro 3D a IFC; plochy jedné barvy v jedné síti. */
export function decalMeshes(d: Decal): DecalMesh[] {
  const by = new Map<string, Vec3[]>();
  const lift = d.raised || LIFT;
  d.art.shapes.forEach((s, i) => {
    const color = d.inks[i] ?? s.color;
    const own = by.get(color) ?? [];
    by.set(color, own);
    for (const p of trianglesOf(s)) own.push(d.at(p, lift));
    if (d.raised) for (const p of sides(d, s)) own.push(p);
  });
  if (!d.image) return [...by].map(([color, points]) => ({ color, points }));
  const uv = d.art.shapes.flatMap((s) =>
    trianglesOf(s).flatMap((p) => [p.x / d.art.width, p.y / d.art.height]),
  );
  return [...by].map(([color, points]) => ({ color, points, uv, image: d.image as string }));
}

/** Obrysy kresby na desce v soustavě projektu. */
export const graphicLines = (m: Model, c: Cabinet, f: GraphicFitting): Vec3[][] =>
  [...cabinetDecals(m, { ...c, fittings: [f] }).values()].flat().flatMap(decalOutlines);
