// Kóty schodiště v půdorysu (K5, navrh-schodiste-2 část 5.1: „délka a šířka ramen, podest, zrcadla
// a prostoru; výškové kóty podest“; ČSN 01 3420, vzorové výkresy 1 : 50). Rozvržení jako Archicad
// automatické kótování a Revit „Aligned Dimension“ po hranách schodiště (Rozhodl Code 142):
// - podélná řada ve směru nástupního ramene: hrany kolmé na směr (nástup, výstup, hrany podest) – délky ramen
//   a hloubky podest řetězem, pod ním celková délka prostoru;
// - příčná řada: hrany rovnoběžné se směrem (okraje ramen, boky podest) – šířky ramen a zrcadlo řetězem, pod
//   ním celková šířka;
// - výškové kóty podest (rámeček) v těžišti podesty, čistá úroveň.
// Hrany šikmé k nástupnímu rameni a okraje po oblouku se do řad nedávají (kótují se ručně).
import { cross, dot, leftNormal, mul, add, type Vec2 } from '../geometry/index.ts';
import type { Model } from '../model/types.ts';
import { flightDir, flightZones } from './footprint.ts';
import { stairDimEdges, type StairDimEdge } from './dim-edges.ts';
import { stairGeometry } from './geometry.ts';
import { polygonCentroid } from './polyline.ts';
import type { Stair } from './types.ts';

export interface StairDimRow {
  /** Dvojice čísel hran (řetěz) – kóta mezi dvěma rovnoběžnými hranami. */
  readonly pairs: readonly (readonly [number, number])[];
  /** Bod, kterým vede kótovací čára řady. */
  readonly point: Vec2;
  readonly kind: 'length' | 'width';
  readonly total: boolean;
}

export interface StairDimPlan {
  readonly rows: readonly StairDimRow[];
  /** Výškové kóty podest: zóna a bod v půdorysu. */
  readonly levels: readonly { readonly zone: number; readonly point: Vec2 }[];
}

export interface StairDimOptions {
  /** Odstup první řady od schodiště (mm modelu). */
  readonly distance: number;
  /** Odstup celkové řady od řetězu (mm modelu). */
  readonly spacing: number;
}

const mid = (e: StairDimEdge): Vec2 => mul(add(e.start, e.end), 0.5);

/** Hrany seřazené podle polohy na ose; hrany ve stejném místě (do 1 mm) jen jednou. */
function stations(edges: readonly StairDimEdge[], axis: Vec2): { edge: number; at: number }[] {
  const all = edges.map((e) => ({ edge: e.edge, at: dot(mid(e), axis) })).sort((a, b) => a.at - b.at);
  return all.filter((x, i) => i === 0 || x.at - (all[i - 1] as { at: number }).at > 1);
}

function rowsAlong(
  edges: readonly StairDimEdge[],
  axis: Vec2,
  across: Vec2,
  at: number,
  o: StairDimOptions,
  kind: StairDimRow['kind'],
): StairDimRow[] {
  const st = stations(edges, axis);
  if (st.length < 2) return [];
  const point = (k: number): Vec2 => add(mul(axis, (st[0] as { at: number }).at), mul(across, at - k));
  const chain = st.slice(1).map((x, i) => [(st[i] as { edge: number }).edge, x.edge] as const);
  const rows: StairDimRow[] = [{ pairs: chain, point: point(o.distance), kind, total: false }];
  if (chain.length > 1) {
    const ends = [(st[0] as { edge: number }).edge, (st[st.length - 1] as { edge: number }).edge] as const;
    rows.push({ pairs: [ends], point: point(o.distance + o.spacing), kind, total: true });
  }
  return rows;
}

/** Řady kót a výškové kóty podest schodiště. */
export function stairDimPlan(model: Model, s: Stair, o: StairDimOptions): StairDimPlan {
  const first = flightZones(s.footprint)[0];
  const edges = stairDimEdges(model, s);
  if (!first || !edges.length) return { rows: [], levels: [] };
  const d = flightDir(first.z);
  const n = leftNormal(d);
  const dirOf = (e: StairDimEdge) => {
    const v = { x: e.end.x - e.start.x, y: e.end.y - e.start.y };
    const len = Math.hypot(v.x, v.y);
    return { x: v.x / len, y: v.y / len };
  };
  const across = edges.filter((e) => Math.abs(cross(dirOf(e), d)) > 0.9999);
  const along = edges.filter((e) => Math.abs(dot(dirOf(e), d)) > 0.9999);
  const pts = edges.flatMap((e) => [e.start, e.end]);
  const vMin = Math.min(...pts.map((p) => dot(p, n)));
  const uMin = Math.min(...pts.map((p) => dot(p, d)));
  // Podélná řada vpravo od směru výstupu (za pravým okrajem), příčná před nástupem.
  const rows = [...rowsAlong(across, d, n, vMin, o, 'length'), ...rowsAlong(along, n, d, uMin, o, 'width')];
  return { rows, levels: landingLevels(model, s) };
}

/**
 * Výškové kóty podest: sousední zóny podest ve stejné výšce (U se třemi zónami podesty) jsou jedna podesta
 * s jednou kótou v těžišti celku (průměr těžišť zón).
 */
export function landingLevels(model: Model, s: Stair): StairDimPlan['levels'] {
  const g = stairGeometry(model, s);
  if (typeof g === 'string') return [];
  const ls = g.skeleton.landings.filter((l) => l.zone >= 0 && s.footprint[l.zone]?.kind === 'landing');
  const groups: (typeof ls)[] = [];
  for (const l of ls) {
    const last = groups[groups.length - 1];
    const prev = last?.[last.length - 1];
    if (last && prev && prev.zone + 1 === l.zone && Math.abs(prev.z - l.z) < 1) last.push(l);
    else groups.push([l]);
  }
  return groups.map((gr) => {
    const cs = gr.map((l) => polygonCentroid(l.outline));
    const point = mul(
      cs.reduce((a, b) => add(a, b), { x: 0, y: 0 }),
      1 / cs.length,
    );
    return { zone: (gr[0] as (typeof ls)[number]).zone, point };
  });
}
