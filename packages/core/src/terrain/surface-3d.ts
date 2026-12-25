// Tvar terénu pro 3D (navrh-teren T1a): povrch z trojúhelníků sítě oříznutý na okolí domu, ořezový kvádr a řez,
// s vynechaným místem pro dům, boky a dno zeminy, vrstevnice a hranice parcel položené na povrch.
// Jen tvar v mm; barvy a materiály přidá okno (základ 11).
import { vec, type Vec2 } from '../geometry/index.ts';
import { pointInPolygon } from '../selection/pick.ts';
import type { Georeference } from '../model/types.ts';
import { Field, type P3, type TerrainField } from './field.ts';
import { MeshField } from './survey/mesh-field.ts';
import { terrainMesh } from './survey/surface.ts';
import type { HousePlace } from './house-place.ts';
import { toLocal } from './place.ts';
import { clipConvex, clipLine, contains, edgesOf, type HalfPlane } from './region.ts';
import { clipToRegion, crossings, lerp, outside, splitZ } from './surface-cut.ts';
import type { GridSource, Site } from './types.ts';

export interface TerrainShape {
  /** Povrch: trojúhelníky [x, y, z, …] v mm a hladké normály. */
  readonly top: readonly number[];
  readonly normals: readonly number[];
  /** Zemina na boku, dně a v rovině řezu: trojúhelníky v mm. */
  readonly soil: readonly number[];
  /** Úsečky [x, y, z, x, y, z, …] v mm. */
  readonly contours: readonly number[];
  readonly mainContours: readonly number[];
  readonly parcels: readonly number[];
}

export interface ShapeInput {
  readonly site: Site;
  readonly georef: Georeference;
  readonly places: readonly HousePlace[];
  /** Svislé roviny ořezu (okolí, kvádr, řez). */
  readonly planes: readonly HalfPlane[];
  /** Výškový ořez (mm); mimo něj se nekreslí nic. */
  readonly zMin: number;
  readonly zMax: number;
  /** Interval vrstevnic (mm) a kolikátá je silná. */
  readonly interval: number;
  readonly major: number;
}

/** Zemina pod nejnižším místem terénu (mm). */
const DEPTH = 1500;
/** Vrstevnice o setinu milimetru výš: výšky v celých cm by jinak trefily vrcholy sítě. */
const NUDGE = 0.01;

/** Obrys, který v oblasti neplatí: místo pro dům, nebo území překryté pozdějším zdrojem (všechny výšky). */
interface Hole extends HousePlace {
  readonly x0: number;
  readonly y0: number;
  readonly x1: number;
  readonly y1: number;
}

const holeOf = (p: HousePlace): Hole => {
  const [xs, ys] = [p.ring.map((q) => q.x), p.ring.map((q) => q.y)];
  return { ...p, x0: Math.min(...xs), y0: Math.min(...ys), x1: Math.max(...xs), y1: Math.max(...ys) };
};

/** Zasahuje kus povrchu do obdélníku kolem obrysu? */
const touches = (poly: readonly P3[], h: Hole) =>
  poly.some((p) => p[0] >= h.x0) &&
  poly.some((p) => p[0] <= h.x1) &&
  poly.some((p) => p[1] >= h.y0) &&
  poly.some((p) => p[1] <= h.y1);

class Builder {
  readonly top: number[] = [];
  readonly normals: number[] = [];
  readonly soil: number[] = [];
  readonly contours: number[] = [];
  readonly mainContours: number[] = [];
  readonly parcels: number[] = [];
  private low = Infinity;
  private readonly ground: (readonly P3[])[] = [];

  constructor(
    private readonly x: ShapeInput,
    private readonly field: TerrainField,
    private readonly holes: readonly Hole[],
    private readonly region: readonly Vec2[],
    private readonly planes: readonly HalfPlane[],
  ) {}

  private triangle(a: P3, b: P3, c: P3) {
    for (const p of [a, b, c]) {
      this.top.push(...p);
      this.normals.push(...this.field.normal(vec(p[0], p[1])));
      this.low = Math.min(this.low, p[2]);
    }
    this.contour([a, b, c]);
  }

  private contour(t: readonly [P3, P3, P3]) {
    const { interval, major, georef } = this.x;
    const zero = georef.elevationBpv * 1000;
    const zs = t.map((p) => p[2] + zero);
    for (let k = Math.ceil(Math.min(...zs) / interval); k * interval + NUDGE <= Math.max(...zs); k++) {
      const z = k * interval + NUDGE - zero;
      const cut = t.flatMap((a, i) => {
        const b = t[(i + 1) % 3] as P3;
        return a[2] <= z === b[2] <= z ? [] : [lerp(a, b, (z - a[2]) / (b[2] - a[2]))];
      });
      if (cut.length === 2) (k % major === 0 ? this.mainContours : this.contours).push(...cut.flat());
    }
  }

  private fan(poly: readonly P3[], out: (a: P3, b: P3, c: P3) => void) {
    for (let i = 1; i + 1 < poly.length; i++) out(poly[0] as P3, poly[i] as P3, poly[i + 1] as P3);
  }

  /** Kus povrchu bez míst pro dům. */
  private put(poly: readonly P3[], from = 0) {
    if (poly.length < 3) return;
    const hit = this.holes.findIndex((h, i) => i >= from && touches(poly, h));
    if (hit < 0) return this.fan(poly, (a, b, c) => this.triangle(a, b, c));
    const h = this.holes[hit] as Hole;
    const [under, rest] = splitZ(poly, h.z0);
    const [inside, over] = splitZ(rest, h.z1);
    this.put(under, hit + 1);
    this.put(over, hit + 1);
    for (const part of outside(inside, h.ring)) this.put(part, hit + 1);
  }

  /** Zemina v rovině vodorovného řezu; uvnitř stavby (sklep) není. */
  private cap(poly: readonly P3[]) {
    const { zMax } = this.x;
    const cut = this.holes.filter((h) => h.z0 < zMax && zMax <= h.z1 && touches(poly, h));
    const parts = cut.reduce((list, h) => list.flatMap((q) => outside(q, h.ring)), [poly]);
    for (const q of parts) this.fan(q, (a, b, c) => this.soil.push(...a, ...b, ...c));
  }

  /** Jeden trojúhelník sítě: ořez v půdorysu, výškový ořez, místa pro dům. */
  private cell(t: readonly [P3, P3, P3]) {
    if (t.some((p) => Number.isNaN(p[2]))) return;
    let poly: readonly P3[] = t;
    if (!t.every((p) => contains(this.planes, vec(p[0], p[1])))) poly = clipToRegion(t, this.planes);
    // Nepravidelný okraj zaměření: dno zeminy má obrys povrchu, ne celé oblasti.
    if (this.field.rim && poly.length > 2) this.ground.push(poly);
    const { zMin, zMax } = this.x;
    const [below, above] = splitZ(poly, zMax);
    if (zMax < Infinity && above.length) this.cap(above.map((p): P3 => [p[0], p[1], zMax]));
    this.put(zMin > -Infinity ? splitZ(below, zMin)[1] : below);
  }

  surface() {
    for (const t of this.field.triangles(this.region)) this.cell(t);
  }

  /** Úsečky po povrchu mezi a–b: konce s výškou a místa pro dům (podlaží nad sebou), ve kterých leží střed. */
  private *along(a: Vec2, b: Vec2): Generator<[P3, P3, Hole[]]> {
    const at = (t: number) => vec(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t);
    const ts = [...this.field.breaks(a, b), ...this.holes.flatMap((h) => crossings(a, b, h.ring))].sort(
      (p, q) => p - q,
    );
    for (let i = 0; i + 1 < ts.length; i++) {
      const [t0, t1] = [ts[i] as number, ts[i + 1] as number];
      if (t1 - t0 < 1e-9) continue;
      const [p, q, m] = [at(t0), at(t1), at((t0 + t1) / 2)];
      // Výška těsně uvnitř úseku: na kraji sítě a na hraně trojúhelníku je stejná.
      const [zp, zq] = [this.field.height(p), this.field.height(q)];
      if (Number.isNaN(zp) || Number.isNaN(zq)) continue;
      const inside = this.holes.filter((h) => pointInPolygon(m, h.ring)).sort((h, k) => h.z0 - k.z0);
      yield [[p.x, p.y, zp], [q.x, q.y, zq], inside];
    }
  }

  /** Okraj sítě se zaměřením uvnitř oblasti. */
  private rim(): (readonly [Vec2, Vec2])[] {
    return (this.field.rim ?? []).flatMap(([a, b]) => {
      const t = clipLine(a, b, this.planes);
      const at = (s: number) => vec(a.x + (b.x - a.x) * s, a.y + (b.y - a.y) * s);
      return t ? [[at(t[0]), at(t[1])] as const] : [];
    });
  }

  /** Boky a dno zeminy po obvodu oblasti. */
  sides() {
    if (!this.top.length && !this.soil.length) return;
    const { zMin, zMax } = this.x;
    const houses = this.holes.filter((h) => h.z0 > -Infinity).map((h) => h.z0);
    const base = Math.max(zMin, Math.min(this.low, zMax, ...houses) - DEPTH);
    const wall = (p: P3, q: P3, lo: number, hiP: number, hiQ: number) => {
      const [tp, tq] = [Math.min(hiP, zMax), Math.min(hiQ, zMax)];
      if (tp <= lo && tq <= lo) return;
      const [cp, cq] = [Math.max(tp, lo), Math.max(tq, lo)];
      this.soil.push(p[0], p[1], lo, q[0], q[1], lo, q[0], q[1], cq);
      this.soil.push(p[0], p[1], lo, q[0], q[1], cq, p[0], p[1], cp);
    };
    const edges = this.region.map((a, k) => [a, this.region[(k + 1) % this.region.length] as Vec2] as const);
    for (const [a, b] of [...edges, ...this.rim()]) {
      for (const [p, q, inside] of this.along(a, b)) {
        // Zemina jen mezi podlažími stavby, pod nimi a nad nimi.
        let from = base;
        for (const h of inside) {
          wall(p, q, from, Math.min(p[2], h.z0), Math.min(q[2], h.z0));
          from = Math.max(from, h.z1);
        }
        wall(p, q, from, p[2], q[2]);
      }
    }
    for (const poly of this.field.rim ? this.ground : [this.region.map((p): P3 => [p.x, p.y, base])]) {
      const floor = poly.map((p): P3 => [p[0], p[1], base]).reverse();
      this.fan(floor, (a, b, c) => this.soil.push(...a, ...b, ...c));
    }
  }

  /** Hranice parcel položené na povrch. */
  borders() {
    const { zMin, zMax, georef } = this.x;
    for (const parcel of this.x.site.parcels)
      for (const ring of parcel.rings)
        ring.forEach((q, k) => {
          const [a, b] = [toLocal(georef, q), toLocal(georef, ring[(k + 1) % ring.length] as typeof q)];
          const t = clipLine(a, b, this.planes);
          if (!t) return;
          const at = (s: number) => vec(a.x + (b.x - a.x) * s, a.y + (b.y - a.y) * s);
          for (const [p, r, inside] of this.along(at(t[0]), at(t[1]))) {
            const z = (p[2] + r[2]) / 2;
            if (z < zMin || z > zMax || inside.some((h) => z > h.z0 && z < h.z1)) continue;
            this.parcels.push(...p, ...r);
          }
        });
  }
}

/** Tvar terénu ze všech zdrojů; pozdější zdroj zakryje dřívější. */
export function terrainShape(x: ShapeInput): TerrainShape {
  const out = { top: [], normals: [], soil: [], contours: [], mainContours: [], parcels: [] } as {
    -readonly [K in keyof TerrainShape]: number[];
  };
  const { terrain } = x.site;
  const mesh = terrain && terrainMesh(terrain);
  const grids = (terrain?.sources ?? []) as readonly GridSource[];
  const fields: TerrainField[] = mesh
    ? [new MeshField(mesh, x.georef)]
    : grids.map((s) => new Field(s, x.georef));
  fields.forEach((field, k) => {
    const region = x.planes.reduce<Vec2[]>((r, h) => (r.length ? clipConvex(r, h) : r), field.corners);
    if (region.length < 3) return;
    const covered = fields.slice(k + 1).map((f) => ({ ring: f.corners, z0: -Infinity, z1: Infinity }));
    const b = new Builder(x, field, [...x.places, ...covered].map(holeOf), region, edgesOf(region));
    b.surface();
    b.sides();
    b.borders();
    for (const key of Object.keys(out) as (keyof TerrainShape)[]) for (const v of b[key]) out[key].push(v);
  });
  return out;
}
