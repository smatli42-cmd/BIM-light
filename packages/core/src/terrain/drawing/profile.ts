// Průběh terénu nad úsečkou v půdorysu (navrh-teren T1b): čára terénu v řezu a pohledu, výšky pro kóty i AI. V každém
// bodě dává do půl milimetru výšku dotazu `terrain.heightAt` (stejný výpočet mezi čtyřmi body sítě jako služba ČÚZK).
import { dist, type Vec2 } from '../../geometry/index.ts';
import type { Georeference } from '../../model/types.ts';
import { gridHeightAt } from '../grid.ts';
import { toJtsk, toLocalZ } from '../place.ts';
import type { TerrainMesh } from '../survey/mesh.ts';
import { terrainMesh } from '../survey/surface.ts';
import type { GridSource, Terrain } from '../types.ts';

/** Bod průběhu: `s` = vzdálenost od začátku úsečky (mm), `z` = výška od ±0,000 (mm). */
export interface ProfilePoint {
  readonly s: number;
  readonly z: number;
}

/** Skok výšky (mm), od kterého je na rozhraní podkladů svislá hrana. */
const STEP = 0.01;

/** O kolik se lomená čára smí lišit od povrchu, který je mezi body sítě mírně prohnutý (mm). */
const SAG = 0.4;

const lerp = (a: Vec2, b: Vec2, t: number): Vec2 => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });

/** Vypustí body, které leží na přímce mezi sousedy. */
function simplified(pts: readonly ProfilePoint[]): ProfilePoint[] {
  const out: ProfilePoint[] = [];
  pts.forEach((p, i) => {
    const [a, b] = [out.at(-1), pts[i + 1]];
    const span = a && b ? b.s - a.s : 0;
    if (a && b && span > 0 && Math.abs(a.z + ((b.z - a.z) * (p.s - a.s)) / span - p.z) < 1e-3) return;
    out.push(p);
  });
  return out;
}

/** Místa na úsečce, kde přechází do jiného pole sítě, jako t (0–1). */
function cells(src: GridSource, g: Georeference, a: Vec2, b: Vec2): number[] {
  const [p, q] = [toJtsk(g, a), toJtsk(g, b)];
  const [x0, x1] = [(p[0] - src.x0) / src.step, (q[0] - src.x0) / src.step];
  const [y0, y1] = [(p[1] - src.y0) / src.step, (q[1] - src.y0) / src.step];
  const out: number[] = [];
  for (const [v, w, n] of [[x0, x1, src.cols], [y0, y1, src.rows]] as const) {
    if (Math.abs(w - v) < 1e-9) continue;
    const [lo, hi] = [Math.max(0, Math.ceil(Math.min(v, w))), Math.min(n - 1, Math.floor(Math.max(v, w)))];
    for (let k = lo; k <= hi; k++) out.push((k - v) / (w - v));
  }
  return out;
} // prettier-ignore

/** Výšky ve čtvrtinách pole → parabola, po které povrch pod úsečkou jde: z(k) pro k = 0–1. */
function parabola(z1: number, z2: number, z3: number) {
  const bend = 8 * (z1 - 2 * z2 + z3);
  return {
    at: (k: number) => z2 + 2 * (z3 - z1) * (k - 0.5) + bend * (k - 0.5) ** 2,
    /** Na kolik rovných kusů ji rozdělit. */
    pieces: Math.max(1, Math.ceil(Math.sqrt(Math.abs(bend) / 4 / SAG))),
  };
}

/** Průběh po síti se zaměřením: rovné úseky mezi hranami trojúhelníků. */
function meshProfile(mesh: TerrainMesh, g: Georeference, a: Vec2, b: Vec2): ProfilePoint[][] {
  const length = dist(a, b);
  const ts = mesh.breaks(toJtsk(g, a), toJtsk(g, b));
  const z = (t: number) => {
    const h = mesh.heightAt(...toJtsk(g, lerp(a, b, t)));
    return h === null ? null : toLocalZ(g, h);
  };
  const out: ProfilePoint[][] = [];
  let open: ProfilePoint[] = [];
  for (let i = 0; i + 1 < ts.length; i++) {
    const [t0, t1] = [ts[i] as number, ts[i + 1] as number];
    // Dva body uvnitř úseku dají přímku; na hraně by výška mohla patřit sousedovi.
    const [p, q] = [z(t0 + (t1 - t0) / 4), z(t0 + ((t1 - t0) * 3) / 4)];
    if (p === null || q === null) {
      if (open.length > 1) out.push(simplified(open));
      open = [];
      continue;
    }
    const [z0, z1] = [p - (q - p) / 2, q + (q - p) / 2];
    const last = open.at(-1);
    if (!last || Math.abs(last.z - z0) > STEP) open.push({ s: t0 * length, z: z0 });
    open.push({ s: t1 * length, z: z1 });
  }
  if (open.length > 1) out.push(simplified(open));
  return out;
}

/** Průběh terénu nad úsečkou a–b; kde terén není, čára se přeruší. */
export function terrainProfile(t: Terrain, g: Georeference, a: Vec2, b: Vec2): ProfilePoint[][] {
  const length = dist(a, b);
  if (length < 1e-6) return [];
  const mesh = terrainMesh(t);
  if (mesh) return meshProfile(mesh, g, a, b);
  // Pozdější podklad v seznamu má přednost.
  const sources = [...(t.sources as readonly GridSource[])].reverse();
  const ts = [...new Set([0, 1, ...sources.flatMap((s) => cells(s, g, a, b))])].sort((x, y) => x - y);
  const out: ProfilePoint[][] = [];
  let open: ProfilePoint[] = [];
  const close = () => {
    if (open.length > 1) out.push(simplified(open));
    open = [];
  };
  for (let i = 0; i + 1 < ts.length; i++) {
    const [t0, t1] = [ts[i] as number, ts[i + 1] as number];
    if (t1 - t0 < 1e-12) continue;
    // Jen body uvnitř pole: na rozhraní podkladů by výška patřila sousedovi.
    const z = (s: GridSource, k: number) => gridHeightAt(s, ...toJtsk(g, lerp(a, b, t0 + (t1 - t0) * k)));
    const src = sources.find((s) => z(s, 0.5) !== null);
    if (!src) {
      close();
      continue;
    }
    const zs = [0.25, 0.5, 0.75].map((k) => toLocalZ(g, z(src, k) ?? NaN)) as [number, number, number];
    const curve = parabola(...zs);
    const last = open.at(-1);
    if (!last || Math.abs(last.z - curve.at(0)) > STEP) open.push({ s: t0 * length, z: curve.at(0) });
    for (let k = 1; k <= curve.pieces; k++)
      open.push({ s: (t0 + ((t1 - t0) * k) / curve.pieces) * length, z: curve.at(k / curve.pieces) });
  }
  close();
  return out;
}

/** Výška čáry ve vzdálenosti `s`; mimo průběh null. */
export function profileAt(lines: readonly (readonly ProfilePoint[])[], s: number): number | null {
  for (const l of lines)
    for (let i = 0; i + 1 < l.length; i++) {
      const [p, q] = [l[i], l[i + 1]] as [ProfilePoint, ProfilePoint];
      if (s < p.s - 1e-6 || s > q.s + 1e-6) continue;
      return q.s - p.s < 1e-9 ? p.z : p.z + ((q.z - p.z) * (s - p.s)) / (q.s - p.s);
    }
  return null;
}
