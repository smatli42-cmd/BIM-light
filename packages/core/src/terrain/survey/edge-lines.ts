// Čáry a kódy ze souboru geodeta → terénní hrany (navrh-teren 3.2 a 3.4, T2). Čára bez jediné výšky (šrafa svahu,
// značka, hranice parcely) se vynechá; rozhodnutí uživatele se při Načíst znovu přenesou (edge-carry.ts).
import type { Breakline, BreaklineKind, BreakVertex } from '../breakline-types.ts';
import type { SurveyPoint, SurveyReading } from '../survey-types.ts';
import type { JtskPoint } from '../types.ts';
import { MAX_BREAKLINES, MAX_TOTAL, MAX_VERTICES } from '../valid-breakline.ts';
import { median } from './coords.ts';
import type { DrawingContent, DrawLine } from './dxf-content.ts';
import { carryEdges } from './edge-carry.ts';
import { EdgeReader, wallPoints, type EdgePoint, type ResolvedEdge } from './edges.ts';
import { isUsed } from './points.ts';
import { saneHeight } from './valid.ts';

/** Čára ze souboru v m S-JTSK. */
export interface DrawnEdge {
  readonly name: string;
  readonly kind: BreaklineKind;
  readonly vertices: readonly { readonly e: number; readonly n: number; readonly z: number | null }[];
}

export interface EdgePlacing {
  readonly at: (x: number, y: number) => JtskPoint;
  /** Zkrácená výška doplněná o stovky. */
  readonly up: (z: number, e: number, n: number) => number;
}

/** Dlouhá čára po částech, které na sebe navazují. */
function split(l: DrawnEdge): DrawnEdge[] {
  const out: DrawnEdge[] = [];
  for (let i = 0; i === 0 || i < l.vertices.length - 1; i += MAX_VERTICES - 1)
    out.push({ ...l, vertices: l.vertices.slice(i, i + MAX_VERTICES) });
  return out;
}

const plain = (t: string) => t.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
/** Druh jen z názvu hladiny je nabídka, uživatel ho změní. */
const kindOf = (layer: string): BreaklineKind =>
  /zidk|zed\b|zdi\b|operna/.test(plain(layer)) ? 'wall' : /obrub/.test(plain(layer)) ? 'kerb' : 'slope';

/** Samostatné úsečky, které na sebe navazují, spojí do lomené čáry; v rozvětvení se nespojuje. */
export function joinedLines(lines: readonly DrawLine[]): DrawLine[] {
  const key = (l: DrawLine, end: 0 | 1) => {
    const p = l.points[end] as DrawLine['points'][number];
    return `${l.row} ${Math.round(p.x * 100)} ${Math.round(p.y * 100)}`;
  };
  const short = lines.filter((l) => l.points.length === 2);
  const at = new Map<string, DrawLine[]>();
  for (const l of short) for (const end of [0, 1] as const) at.set(key(l, end), [...(at.get(key(l, end)) ?? []), l]); // prettier-ignore
  const used = new Set<DrawLine>();
  /** Další úsečky za koncem čáry. */
  const follow = (from: DrawLine, end: 0 | 1) => {
    const out: { p: DrawLine['points'][number]; z: number | null }[] = [];
    let [last, side] = [from, end];
    for (;;) {
      const k = key(last, side);
      const both = at.get(k) ?? [];
      const next = both.length === 2 ? both.find((l) => l !== last) : undefined;
      if (!next || used.has(next)) return out;
      used.add(next);
      side = key(next, 0) === k ? 1 : 0;
      out.push({ p: next.points[side] as DrawLine['points'][number], z: next.zs?.[side] ?? null });
      last = next;
    }
  };
  return lines.flatMap((l): DrawLine[] => {
    if (l.points.length !== 2) return [l];
    if (used.has(l)) return [];
    used.add(l);
    const own = l.points.map((p, i) => ({ p, z: l.zs?.[i] ?? null }));
    const all = [...follow(l, 0).reverse(), ...own, ...follow(l, 1)];
    const zs = all.map((v) => v.z);
    return [{ points: all.map((v) => v.p), row: l.row, ...(zs.some((z) => z !== null) && { zs }) }];
  });
}

/** Čáry z hladin, které mají význam „terénní hrany“. */
export function drawingEdges(c: DrawingContent, reading: SurveyReading, to: EdgePlacing): DrawnEdge[] {
  const layer = new Map(c.rows.map((r) => [r.key, r.layer]));
  return joinedLines(c.lines.filter((l) => reading.layers?.[l.row] === 'edges')).flatMap((l) => {
    const name = layer.get(l.row) ?? '';
    const vertices = l.points.map((p, i) => {
      const [e, n] = to.at(p.x, p.y);
      const z = l.zs?.[i] ?? null;
      const real = z === null ? null : to.up(z, e, n);
      // Výška mimo republiku (čáry nakreslené ve 3 m) není výška terénu.
      return { e, n, z: real !== null && saneHeight(real) ? real : null };
    });
    return split({ name, kind: kindOf(name), vertices });
  });
}

/** Dál od sebe už body téhož kódu jednu hranu netvoří (m). */
const NEXT = 30;

/** Body s kódem hrany, které jdou v seznamu po sobě. */
export function codeEdges(points: readonly (SurveyPoint | null)[], codes: readonly string[]): DrawnEdge[] {
  const out: { name: string; kind: BreaklineKind; vertices: { e: number; n: number; z: null }[] }[] = [];
  let last: SurveyPoint | null = null;
  for (const p of points) {
    const on = p?.code !== undefined && codes.includes(p.code) && p.state !== 'excluded';
    if (on) {
      const v = { e: p.e, n: p.n, z: null };
      const near = last?.code === p.code && Math.hypot(last.e - p.e, last.n - p.n) <= NEXT;
      if (near) out.at(-1)?.vertices.push(v);
      else out.push({ name: p.code as string, kind: kindOf(p.code as string), vertices: [v] });
    }
    last = on ? p : null;
  }
  return out.filter((l) => l.vertices.length > 1).flatMap(split);
}

/** Výška čáry, která s body nesouhlasí, je plochý výkres s jednou výškou pro všechno. */
const TRUST = 0.5;

function trusted(l: DrawnEdge, reader: EdgeReader, real: boolean): BreakVertex[] {
  const flat: BreakVertex[] = l.vertices.map(({ e, n }) => ({ e, n }));
  const zs = l.vertices.flatMap((v) => (v.z === null ? [] : [v.z]));
  if (!zs.length) return flat;
  const r = reader.resolve({ id: '', kind: 'slope', name: '', vertices: flat });
  const off = r.vertices.flatMap((v) => {
    const z = v.from === 'point' && v.own !== null ? l.vertices[v.own]?.z : null;
    return z === null || z === undefined ? [] : [Math.abs(z - (v.z as number))];
  });
  const varied = Math.max(...zs) - Math.min(...zs) > 0.01;
  if (off.length ? median(off) > TRUST : !real && !varied) return flat;
  return l.vertices.map(({ e, n, z }) => ({ e, n, ...(z !== null && { z, from: 'z' as const }) }));
}

/** Zídku ze dvou čar pozná: vedou do 60 cm od sebe, jedna je pořád výš. */
const PAIR = 0.6;
const KERB = 0.25;

function footOf(a: ResolvedEdge, b: ResolvedEdge): number | null {
  if (a.length < 0.7 * b.length || b.length < 0.7 * a.length) return null;
  const drop = a.vertices.map((v) => {
    let best: { d: number; z: number | null } = { d: Infinity, z: null };
    for (let i = 1; i < b.vertices.length; i++) {
      const [p, q] = [b.vertices[i - 1], b.vertices[i]];
      if (!p || !q) continue;
      const [dx, dy] = [q.e - p.e, q.n - p.n];
      const k = Math.min(1, Math.max(0, ((v.e - p.e) * dx + (v.n - p.n) * dy) / (dx * dx + dy * dy || 1)));
      const d = Math.hypot(v.e - p.e - dx * k, v.n - p.n - dy * k);
      if (d < best.d) best = { d, z: p.z === null || q.z === null ? null : p.z + (q.z - p.z) * k };
    }
    return best.d > PAIR ? NaN : best.z === null || v.z === null ? null : v.z - best.z;
  });
  if (drop.some((d) => Number.isNaN(d))) return null;
  const known = drop.filter((d): d is number => d !== null);
  return known.length > 1 && known.every((d) => d >= 0.02) ? median(known) : null;
}

function paired(list: readonly ResolvedEdge[]): Breakline[] {
  const used = new Set<ResolvedEdge>();
  const walls = new Map<ResolvedEdge, Breakline>();
  const box = (r: ResolvedEdge) => r.vertices.reduce((b, v) => [Math.min(b[0], v.e), Math.min(b[1], v.n), Math.max(b[2], v.e), Math.max(b[3], v.n)] as const, [Infinity, Infinity, -Infinity, -Infinity] as readonly [number, number, number, number]); // prettier-ignore
  const boxes = list.map((r) => ({ r, b: box(r) })).sort((x, y) => x.b[0] - y.b[0]);
  boxes.forEach(({ r, b }, i) => {
    for (let k = i + 1; k < boxes.length && (boxes[k] as (typeof boxes)[number]).b[0] <= b[2] + PAIR; k++) {
      const { r: s, b: c } = boxes[k] as (typeof boxes)[number];
      if (used.has(r) || used.has(s) || c[1] > b[3] + PAIR || c[3] < b[1] - PAIR) continue;
      for (const [head, foot] of [[r, s], [s, r]] as const) {
        const drop = footOf(head, foot);
        if (drop === null) continue;
        used.add(head).add(foot);
        const kind = head.line.kind === 'slope' ? (drop > KERB ? 'wall' : 'kerb') : head.line.kind;
        walls.set(head, { ...head.line, kind, foot: foot.line.vertices });
        break;
      }
    }
  });
  return list.flatMap((r) => walls.get(r) ?? (used.has(r) ? [] : [r.line]));
} // prettier-ignore

/** Hrany, které mají v souboru aspoň jednu výšku; stejná jména se očíslují. */
export const breaklinesFrom = (drawn: readonly DrawnEdge[], points: readonly SurveyPoint[], old: readonly Breakline[] = []): Breakline[] =>
  capped(allEdges(drawn, points, old)); // prettier-ignore

/** Kolik hran se do projektu vejde; další zůstanou podkladem a okno to řekne. */
export function capped(list: readonly Breakline[]): Breakline[] {
  let total = 0;
  return list.slice(0, MAX_BREAKLINES).filter((l) => (total += l.vertices.length) <= MAX_TOTAL);
}

/** Čáry, které mají aspoň dvě výšky z bodů: přes jiné (šrafy svahu) se výšky bodů porovnávají dál. */
export function solidLines(drawn: readonly DrawnEdge[], points: readonly SurveyPoint[]): DrawnEdge['vertices'][] {
  const list = points.flatMap(({ e, n, z, state }): EdgePoint[] => (z === null || state === 'excluded' ? [] : [{ e, n, z }]));
  const reader = new EdgeReader(list, null);
  return drawn.filter((l) => l.vertices.filter((v) => v.z !== null).length > 1 || reader.resolve({ id: '', kind: 'slope', name: '', vertices: l.vertices.map(({ e, n }) => ({ e, n })) }).points > 1).map((l) => l.vertices);
} // prettier-ignore

export function allEdges(drawn: readonly DrawnEdge[], points: readonly SurveyPoint[], old: readonly Breakline[] = []): Breakline[] {
  if (!drawn.length) return [];
  const used = points.filter(isUsed);
  const real = used.filter((p) => p.from === 'z').length > used.length / 2;
  const list = used.map(({ e, n, z, low }): EdgePoint => ({ e, n, z, ...(low !== undefined && { low }) }));
  const reader = new EdgeReader(list, null);
  const taken = new Set(old.map((l) => l.id));
  let no = 0;
  const newId = (): string => (taken.has(`edge-${++no}`) ? newId() : `edge-${no}`);
  const lines = drawn.map((l): Breakline => ({ id: newId(), kind: l.kind, name: l.name, vertices: trusted(l, reader, real) })); // prettier-ignore
  const carried = carryEdges(lines, old);
  const seen = carried
    .map((l) => reader.resolve(l))
    // Čára, na které u bodů čekají dvě výšky, je v seznamu, aby šla označit za zídku.
    .filter((r) => r.vertices.some((v) => v.z !== null) || wallPoints(points, { ...r.line, kind: 'wall' }).length);
  const settled = new Set(old.map((l) => l.id));
  const fresh = seen.filter((r) => !settled.has(r.line.id));
  const all = [...seen.filter((r) => settled.has(r.line.id)).map((r) => r.line), ...paired(fresh)];
  const order = new Map(carried.map((l, i) => [l.id, i]));
  all.sort((a, b) => (order.get(a.id) ?? 0) - (order.get(b.id) ?? 0));
  const count = new Map<string, number>();
  for (const l of all) count.set(l.name, (count.get(l.name) ?? 0) + 1);
  const nth = new Map<string, number>();
  return all.map((l) => {
    if ((count.get(l.name) ?? 0) < 2) return l;
    nth.set(l.name, (nth.get(l.name) ?? 0) + 1);
    return { ...l, name: `${l.name} ${nth.get(l.name)}` };
  });
} // prettier-ignore
