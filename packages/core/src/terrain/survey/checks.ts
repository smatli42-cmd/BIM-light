// Kontroly bodů zaměření (navrh-teren 3.2): chybějící výška, výška mimo sousedy a dva body na jednom místě. Bod
// s nálezem čeká na rozhodnutí a do terénu nevstoupí; program číslo nikdy nedoplní sám.
import type { SurveyPoint } from '../survey-types.ts';
import { median } from './coords.ts';
import { EdgeWalls } from './edge-cross.ts';
import { PlaneHash } from './hash.ts';

export type Ground = (e: number, n: number) => number | null;

const NEIGHBOURS = 6;
/** Nejmenší odchylka (m), která je k řešení. */
const LEAST = 0.8;

/**
 * Nejbližší body s výškou na téže straně hran; málo jich = nic se neporovnává. Bod na hraně se měří s ostatními body
 * téže hrany, body cizí hrany jsou zlom svahu a neporovnávají se.
 */
function around(hash: PlaneHash<SurveyPoint>, p: SurveyPoint, step: number, walls: EdgeWalls): SurveyPoint[] {
  const own = walls.empty ? new Set<number>() : walls.on([p.e, p.n]);
  const shares = (q: SurveyPoint) => [...walls.on([q.e, q.n])].some((l) => own.has(l));
  const fits = (q: SurveyPoint) => {
    if (own.size) return shares(q);
    return !walls.on([q.e, q.n]).size && !walls.between([p.e, p.n], [q.e, q.n]);
  };
  const enough = own.size ? 3 : NEIGHBOURS;
  for (let r = step; r < step * 40; r *= 2) {
    const got = hash.near(p.e, p.n, r).filter((q) => q !== p && (walls.empty || fits(q)));
    if (got.length < enough) continue;
    const d = (q: SurveyPoint) => Math.hypot(q.e - p.e, q.n - p.n);
    return got.sort((a, b) => d(a) - d(b)).slice(0, NEIGHBOURS);
  }
  return [];
}

/** Dva body na jednom místě: stejná výška = jeden bod, jiná = čeká. */
export function mergeSame(points: readonly SurveyPoint[]): { points: SurveyPoint[]; doubled: number } {
  const at = new Map<string, number>();
  const out: SurveyPoint[] = [];
  let doubled = 0;
  for (const p of points) {
    const key = `${Math.round(p.e * 100)} ${Math.round(p.n * 100)}`;
    const i = at.get(key);
    const first = i === undefined ? undefined : out[i];
    if (i === undefined || !first) {
      at.set(key, out.length);
      out.push(p);
      continue;
    }
    if (p.z === null || first.z === null || Math.abs(p.z - first.z) < 0.005) {
      doubled++;
      if (first.z === null && p.z !== null) out[i] = p;
    } else if (!first.other)
      out[i] = { ...first, issue: 'same', state: 'waiting', other: { z: p.z, text: p.text ?? String(p.z) } };
  }
  return { points: out, doubled };
}

/** `edges` = terénní hrany: skok výšky přes ně chyba není. */
export function checkPoints(
  points: readonly SurveyPoint[],
  ground?: Ground,
  edges: ConstructorParameters<typeof EdgeWalls>[0] = [],
): SurveyPoint[] {
  const walls = new EdgeWalls(edges);
  const known = points.filter((p) => p.z !== null && p.issue !== 'orphan' && p.state !== 'excluded');
  if (known.length < 4) return [...points];
  const [es, ns] = [known.map((p) => p.e), known.map((p) => p.n)];
  const width = (v: number[]) => v.reduce((a, b) => Math.max(a, b), -Infinity) - v.reduce((a, b) => Math.min(a, b), Infinity); // prettier-ignore
  const step = Math.max(Math.sqrt((width(es) * width(ns)) / known.length), 0.1) * 1.5;
  const hash = new PlaneHash(known, step, (p) => [p.e, p.n]);
  // Rozdíl proti ČÚZK, je-li: svah a hrany pak za chybu neplatí.
  const rest = new Map<SurveyPoint, number>();
  for (const p of known) {
    const g = ground?.(p.e, p.n);
    if (g !== null && g !== undefined) rest.set(p, (p.z as number) - g);
  }
  const all = [...rest.values()];
  const usual = median(all);
  const limit = Math.max(LEAST, 5 * median(all.map((v) => Math.abs(v - usual))));
  return points.map((p) => {
    if (p.checked || p.state === 'excluded') return p;
    const list = around(hash, p, step, walls);
    if (!list.length) return p;
    const near = Math.round(median(list.map((q) => q.z as number)) * 100) / 100;
    if (p.z === null) return { ...p, near };
    if (p.issue) return p;
    const spread = Math.max(...list.map((q) => Math.abs((q.z as number) - near)));
    let bad = Math.abs(p.z - near) > 3 * Math.max(spread > 5 ? LEAST : spread, LEAST);
    const mine = rest.get(p);
    const theirs = list.flatMap((q) => rest.get(q) ?? []);
    if (mine !== undefined && theirs.length > 2) bad = Math.abs(mine - median(theirs)) > limit;
    return bad ? { ...p, issue: 'suspect' as const, state: 'waiting' as const, near } : p;
  });
}

/** Návrh opravy, když je bod vedle o celých 10 nebo 100 m; jinak null. */
export function typoFix(p: SurveyPoint): number | null {
  if (p.z === null || p.near === undefined) return null;
  const d = p.z - p.near;
  for (const by of [10, 100]) if (Math.abs(Math.abs(d) - by) < by * 0.2) return Math.round((p.z - Math.sign(d) * by) * 100) / 100; // prettier-ignore
  return null;
}
