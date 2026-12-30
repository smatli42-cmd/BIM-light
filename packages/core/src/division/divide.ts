// Rozdělení dílu (nebo buňky zóny) čarou a na mřížku n × m (návrh dělení ploch 3.2, 3.6; Rozhodl Code 3):
// čára vede jen přes vybraný díl (od jeho hrany k hraně), `surface` přes celou plochu. Rozdělený díl si
// nechá id, typ i počátek na kusu vlevo / dole, ostatní kusy dostanou nová id se stejným typem; buňka zóny
// se rozdělí na díly s typem zóny. Čisté funkce – příkazy jen ověří vstup a uloží výsledek.
import { components, neighbours } from './adjacency.ts';
import { cellAt, tileCentre } from './cells.ts';
import { nextDividerId, nextPartId } from './data.ts';
import { runLayout, type RunLayout } from './layout.ts';
import { clipParam, lineOf, pointAt, uEnd, uStart, type Line } from './line.ts';
import { endRef, EPS, hitParam, type RunExtent, type Seg } from './segments.ts';
import { settle } from './settle.ts';
import type { Divider, DividerAt, DividerDir, DivisionPart, FreePoint, SurfaceDivision } from './types.ts';

/** Cíl úpravy: buňky úseku (indexy `grid.cells`) a jejich vlastník (díl, nebo null = zóna). */
export interface Target {
  readonly run: number;
  readonly cells: readonly number[];
  readonly owner: string | null;
}

/** Úsek přímky přes buňky (parametry a, b po přímce) s odkazy na čáry na koncích. */
export interface Interval {
  readonly a: number;
  readonly b: number;
  readonly ends: readonly [string, string];
}

/** Nová čára bez id a konců: směr, poloha (u šikmé dva body). */
export interface DividerSpec {
  readonly dir: DividerDir;
  readonly at: DividerAt;
  readonly pts?: readonly [FreePoint, FreePoint];
}

/** Úsečka, kterou přímka protne v parametru `t` (konec intervalu). */
function segAtParam(segs: readonly Seg[], line: Line, t: number): Seg | undefined {
  return segs
    .map((s) => ({ s, h: hitParam(line, s) }))
    .filter((x) => x.h !== null && Math.abs((x.h as number) - t) <= EPS)
    .sort((x, y) => Math.abs((x.h as number) - t) - Math.abs((y.h as number) - t))[0]?.s;
}

/** Úseky, kde přímka `line` prochází buňkami `set`, s odkazy na čáry na koncích. */
export function crossings(l: RunLayout, set: ReadonlySet<number>, line: Line): Interval[] {
  const c = clipParam(line, { u0: uStart(l.ext), u1: uEnd(l.ext), v0: l.ext.vb, v1: l.ext.vt });
  if (!c) return [];
  const hits = l.segs.map((s) => hitParam(line, s)).filter((t): t is number => t !== null);
  const all = [c[0], c[1], ...hits.filter((t) => t > c[0] + EPS && t < c[1] - EPS)].sort((a, b) => a - b);
  const ts = all.filter((t, i) => i === 0 || t - (all[i - 1] as number) > EPS);
  const n = Math.abs(line.d.x) < 1e-9 ? { x: 1, y: 0 } : { x: -line.d.y, y: line.d.x };
  const out: Interval[] = [];
  let start = -1;
  const close = (k: number) => {
    const [a, b] = [ts[start] as number, ts[k] as number];
    const lo = start === 0 ? undefined : segAtParam(l.segs, line, a);
    const hi = k === ts.length - 1 ? undefined : segAtParam(l.segs, line, b);
    out.push({ a, b, ends: [lo ? endRef(lo) : 'edge', hi ? endRef(hi) : 'edge'] });
    start = -1;
  };
  for (let k = 0; k + 1 < ts.length; k++) {
    const m = pointAt(line, ((ts[k] as number) + (ts[k + 1] as number)) / 2);
    const cell = cellAt(l.grid, m.x + 2 * EPS * n.x, m.y + 2 * EPS * n.y);
    const inside = cell >= 0 && set.has(cell);
    if (inside && start < 0) start = k;
    if (!inside && start >= 0) close(k);
  }
  if (start >= 0) close(ts.length - 1);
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
  const c = r ? tileCentre(r) : { x: 0, y: 0 };
  return { u: c.x, v: c.y };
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

/** Rozdělí cíl čarou `spec`; `near` (parametr po přímce) vybere úsek u kliknutého místa (jinak nejdelší). */
export function divideTarget(
  div: SurfaceDivision,
  exts: readonly RunExtent[],
  t: Target,
  spec: DividerSpec,
  opts: { surface?: boolean; near?: number } = {},
): { division: SurfaceDivision; created: string[] } | string {
  const ext = exts[t.run];
  if (!ext) return 'Úsek plochy neexistuje';
  const id = nextDividerId(div);
  const line = lineOf(spec, ext);
  if (!line) return 'Čára leží mimo plochu';
  const l = runLayout(div, t.run, ext);
  const set = new Set(t.cells);
  const ivs = crossings(l, opts.surface ? new Set(l.grid.cells.map((_, k) => k)) : set, line);
  const near = opts.near;
  const iv =
    (near !== undefined ? ivs.find((x) => near >= x.a - EPS && near <= x.b + EPS) : undefined) ??
    [...ivs].sort((a, b) => b.b - b.a - (a.b - a.a))[0];
  if (!iv)
    return spec.dir === 'v'
      ? 'Svislá čára v tomto místě dílem neprochází'
      : spec.dir === 'h'
        ? 'Vodorovná čára dílem neprochází'
        : 'Šikmá čára dílem neprochází';
  const ends = opts.surface ? (['edge', 'edge'] as const) : iv.ends;
  const d: Divider = { id, ...(t.run > 0 && { run: t.run }), ...spec, ends };
  const r = splitGroups(div, exts, t.run, [d], (_, k) => opts.surface === true || set.has(k));
  if (!r.created.length) return 'Čára díl nerozdělí (leží na hraně nebo už tam čára je)';
  // Několik šikmých čar těsně u sebe: dva díly by měly stejný podpis a jeden by zmizel (odřezek smí).
  const now = new Set(runLayout(r.division, t.run, ext).owner);
  const pieces = [t.owner, ...r.created].filter((o) => o !== null && now.has(o));
  if (pieces.length < 2 || l.owner.some((o) => o !== null && !now.has(o)))
    return 'Čára by v tomto místě mezi šikmými čarami spojila dva díly – posuň ji nebo ji veď jinudy';
  return { division: r.division, created: [id, ...r.created.filter((o) => now.has(o))] };
}

/** Vazba polohy u / v na bližší konec líce (svislá) nebo na podlahu (vodorovná), zaokrouhleno na 0,1 mm. */
export function bindAt(dir: 'v' | 'h', pos: number, ext: RunExtent): DividerAt {
  const r = (x: number) => Math.round(x * 10) / 10;
  // Bod těsně za okrajem (zaokrouhlení) nesmí dát zápornou vzdálenost od konce líce nebo podlahy.
  if (dir === 'h') return { from: 'floor', d: Math.max(0, r(pos - (ext.vo ?? 0))) };
  const u = pos - uStart(ext);
  if (u <= ext.length / 2) return { from: 'start', d: Math.max(0, r(u)) };
  return { from: 'end', d: Math.max(0, r(ext.length - u)) };
}

/** Bod šikmé čáry s vazbou: vodorovně k bližšímu konci líce, výška od podlahy. */
export const bindPoint = (p: { x: number; y: number }, ext: RunExtent): FreePoint => ({
  u: bindAt('v', p.x, ext),
  v: bindAt('h', p.y, ext),
});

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
    // Poloha je v souřadnicích plochy, vazba se měří od jejího začátku (u) a od podlahy (v).
    const d = pos - (dir === 'v' ? uStart(ext) : (ext.vo ?? 0));
    const line = lineOf({ dir, at: { from: dir === 'v' ? 'start' : 'floor', d } }, ext);
    for (const iv of line ? crossings(l, set, line) : []) {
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
