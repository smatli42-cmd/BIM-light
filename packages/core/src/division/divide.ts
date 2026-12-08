// Rozdělení dílu (nebo buňky zóny) čarou a na mřížku n × m (návrh dělení ploch 3.2, 3.6; Rozhodl Code 3):
// čára vede jen přes vybraný díl (od jeho hrany k hraně), `surface` přes celou plochu. Rozdělený díl si
// nechá id, typ i počátek na kusu vlevo / dole, ostatní kusy dostanou nová id se stejným typem; buňka zóny
// se rozdělí na díly s typem zóny. Čisté funkce – příkazy jen ověří vstup a uloží výsledek.
import { components, neighbours } from './adjacency.ts';
import { cellAt } from './cells.ts';
import { nextDividerId, nextPartId } from './data.ts';
import { runLayout, type RunLayout } from './layout.ts';
import { dividerPos, EPS, type RunExtent, type Seg } from './segments.ts';
import { endBeyond, settle } from './settle.ts';
import type { Divider, DividerAt, DivisionPart, SurfaceDivision } from './types.ts';

/** Cíl úpravy: buňky úseku (indexy `grid.cells`) a jejich vlastník (díl, nebo null = zóna). */
export interface Target {
  readonly run: number;
  readonly cells: readonly number[];
  readonly owner: string | null;
}

export interface Interval {
  readonly a: number;
  readonly b: number;
  readonly ends: readonly [string, string];
}

/** Úseky, kde čára směru `dir` v poloze `pos` prochází buňkami `set`, s odkazy na čáry na koncích. */
export function crossings(l: RunLayout, set: ReadonlySet<number>, dir: 'v' | 'h', pos: number): Interval[] {
  const g = l.grid;
  const along = dir === 'v' ? g.ys : g.xs;
  const out: Interval[] = [];
  let start = -1;
  for (let k = 0; k <= along.length - 1; k++) {
    const mid = k + 1 < along.length ? ((along[k] as number) + (along[k + 1] as number)) / 2 : NaN;
    const c = Number.isNaN(mid)
      ? -1
      : dir === 'v'
        ? cellAt(g, pos + 2 * EPS, mid)
        : cellAt(g, mid, pos + 2 * EPS);
    const inside = c >= 0 && set.has(c);
    if (inside && start < 0) start = k;
    if (!inside && start >= 0) {
      const [a, b] = [along[start] as number, along[k] as number];
      const lo = endBeyond(l.segs, dir, pos, a, -1);
      const hi = endBeyond(l.segs, dir, pos, b, 1);
      out.push({
        a,
        b,
        ends: [Math.abs(a - (along[0] as number)) <= EPS ? 'edge' : lo, k === along.length - 1 ? 'edge' : hi],
      });
      start = -1;
    }
  }
  return out;
}

/** Typ nového dílu z kusu vlastníka `owner` (díl) nebo zóny buňky. */
function typeOf(div: SurfaceDivision, l: RunLayout, owner: string | null, cell: number) {
  if (owner) return div.parts.find((p) => p.id === owner)?.typeId ?? null;
  const zone = l.grid.cells[cell]?.zone;
  return l.ext.bands.find((b) => b.index === zone)?.typeId ?? null;
}

/** Střed buňky (první políčko) – pořadí kusů zleva doprava, zdola nahoru. */
const centre = (l: RunLayout, k: number) => {
  const r = l.grid.cells[k]?.rects[0];
  return r ? { u: (r.u0 + r.u1) / 2, v: (r.v0 + r.v1) / 2 } : { u: 0, v: 0 };
};

/**
 * Po přidání čar `added` rozdělí skupiny buněk (vlastník → buňky nového rozvržení) na souvislé kusy:
 * první kus (dole vlevo) si nechá vlastníka, další dostanou nová id. Vrací nové dělení a id nových dílů.
 */
function splitGroups(
  div: SurfaceDivision,
  exts: readonly RunExtent[],
  run: number,
  added: readonly Divider[],
  groups: (old: RunLayout, k: number) => boolean,
) {
  const ext = exts[run] as RunExtent;
  const old = runLayout(div, run, ext);
  const next: SurfaceDivision = { ...div, dividers: [...div.dividers, ...added] };
  const l = runLayout(next, run, ext);
  const oldOf = l.grid.cells.map((_, k) => cellAt(old.grid, centre(l, k).u, centre(l, k).v));
  const owners: (string | null)[] = oldOf.map((o) => (o >= 0 ? (old.owner[o] ?? null) : null));
  const barrier: Seg[] = l.segs.filter((s) => added.some((d) => d.id === s.id));
  const pairs = neighbours(l, barrier);
  const keys = new Map<string, number[]>();
  oldOf.forEach((o, k) => {
    if (o < 0 || !groups(old, o)) return;
    const key = old.owner[o] ?? `zone:${old.grid.cells[o]?.zone}`;
    keys.set(key, [...(keys.get(key) ?? []), k]);
  });
  const parts: DivisionPart[] = [];
  const created: string[] = [];
  for (const cells of keys.values()) {
    const comps = components(cells, pairs);
    if (comps.length < 2) continue;
    const minV = (c: number[]) => Math.min(...c.map((k) => centre(l, k).v));
    const minU = (c: number[]) => Math.min(...c.map((k) => centre(l, k).u));
    comps.sort((a, b) => minV(a) - minV(b) || minU(a) - minU(b));
    const owner = owners[cells[0] as number] ?? null;
    const typeId = typeOf(div, old, owner, oldOf[cells[0] as number] as number);
    comps.forEach((comp, n) => {
      let id = n === 0 ? owner : null;
      if (!id) {
        id = nextPartId({ ...next, parts: [...div.parts, ...parts] });
        parts.push({ id, typeId, ...(run > 0 && { run }), cells: [] });
        created.push(id);
      }
      for (const k of comp) owners[k] = id;
    });
  }
  const { division } = settle({ ...next, parts: [...div.parts, ...parts] }, exts, (x) =>
    x.run === run ? owners : x.owner,
  );
  return { division, created };
}

/** Rozdělí cíl čarou `dir` v poloze `at`; `near` vybere úsek čáry u kliknutého místa (jinak nejdelší). */
export function divideTarget(
  div: SurfaceDivision,
  exts: readonly RunExtent[],
  t: Target,
  dir: 'v' | 'h',
  at: DividerAt,
  opts: { surface?: boolean; near?: number } = {},
): { division: SurfaceDivision; created: string[] } | string {
  const ext = exts[t.run];
  if (!ext) return 'Úsek plochy neexistuje';
  const id = nextDividerId(div);
  const pos = dividerPos({ id, dir, at, ends: ['edge', 'edge'] }, ext);
  const l = runLayout(div, t.run, ext);
  const set = new Set(t.cells);
  const ivs = crossings(l, opts.surface ? new Set(l.grid.cells.map((_, k) => k)) : set, dir, pos);
  const near = opts.near;
  const iv =
    (near !== undefined ? ivs.find((x) => near >= x.a - EPS && near <= x.b + EPS) : undefined) ??
    [...ivs].sort((a, b) => b.b - b.a - (a.b - a.a))[0];
  if (!iv)
    return dir === 'v' ? 'Svislá čára v tomto místě dílem neprochází' : 'Vodorovná čára dílem neprochází';
  const ends = opts.surface ? (['edge', 'edge'] as const) : iv.ends;
  const d: Divider = { id, ...(t.run > 0 && { run: t.run }), dir, at, ends };
  const r = splitGroups(div, exts, t.run, [d], (_, k) => opts.surface === true || set.has(k));
  if (!r.created.length) return 'Čára díl nerozdělí (leží na hraně nebo už tam čára je)';
  return { division: r.division, created: [id, ...r.created] };
}

/** Vazba polohy u / v na bližší konec líce (svislá) nebo na podlahu (vodorovná), zaokrouhleno na 0,1 mm. */
export function bindAt(dir: 'v' | 'h', pos: number, ext: RunExtent): DividerAt {
  const r = (x: number) => Math.round(x * 10) / 10;
  if (dir === 'h') return { from: 'floor', d: r(pos) };
  return pos <= ext.length / 2 ? { from: 'start', d: r(pos) } : { from: 'end', d: r(ext.length - pos) };
}

/** Rozdělí cíl na `cols` × `rows` stejných polí (obálka cíle). */
export function divideGrid(
  div: SurfaceDivision,
  exts: readonly RunExtent[],
  t: Target,
  cols: number,
  rows: number,
): { division: SurfaceDivision; created: string[] } | string {
  const ext = exts[t.run];
  if (!ext) return 'Úsek plochy neexistuje';
  const l = runLayout(div, t.run, ext);
  const set = new Set(t.cells);
  const rs = t.cells.flatMap((k) => l.grid.cells[k]?.rects ?? []);
  if (!rs.length) return 'Díl nemá buňky';
  const [u0, u1] = [Math.min(...rs.map((r) => r.u0)), Math.max(...rs.map((r) => r.u1))];
  const [v0, v1] = [Math.min(...rs.map((r) => r.v0)), Math.max(...rs.map((r) => r.v1))];
  if ((u1 - u0) / cols < 10 || (v1 - v0) / rows < 10) return 'Pole by byla menší než 10 mm';
  const added: Divider[] = [];
  const add = (dir: 'v' | 'h', pos: number) => {
    for (const iv of crossings(l, set, dir, pos)) {
      const id = nextDividerId({ ...div, dividers: [...div.dividers, ...added] });
      added.push({ id, ...(t.run > 0 && { run: t.run }), dir, at: bindAt(dir, pos, ext), ends: iv.ends });
    }
  };
  for (let c = 1; c < cols; c++) add('v', Math.round(u0 + ((u1 - u0) * c) / cols));
  for (let r = 1; r < rows; r++) add('h', Math.round(v0 + ((v1 - v0) * r) / rows));
  if (!added.length) return 'Díl nejde rozdělit';
  const r = splitGroups(div, exts, t.run, added, (_, k) => set.has(k));
  return { division: r.division, created: [...added.map((d) => d.id), ...r.created] };
}
