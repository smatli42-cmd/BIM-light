// Dělení líce při sloučení dvou stěn (nález NJ-1): líc výsledné stěny má zóny první stěny a povrch druhé
// stěny na něm zůstane jako díly za svislou čárou v místě zaniklého uzlu. Čáry a díly obou stěn zůstanou na
// místě; hranice zón druhé stěny, které první nemá, se stanou vodorovnými čarami. Jen výpočet.
import type { Id } from '../ids/index.ts';
import { EPS, type RunExtent } from '../division/segments.ts';
import type { Divider, DividerAt, DivisionPart, SurfaceDivision } from '../division/types.ts';
import { partRun } from '../division/layout.ts';
import type { FaceRun } from './faces.ts';
import { bind, posOf } from './split-regions.ts';
import type { CoveringZone } from './types.ts';
import { zoneBands } from './zones.ts';

/** Úsek líce původní stěny a jeho povrchy. */
export interface OldFace {
  readonly run: number;
  readonly R: FaceRun;
  readonly zones: readonly CoveringZone[];
  readonly division: SurfaceDivision;
  /** Zóny zůstanou zónami výsledného líce (první stěna); jinak se z nich stanou díly. */
  readonly base: boolean;
  /** Zóna s vlastním počátkem spárořezu – drží samostatně, i když má stejný typ jako soused. */
  readonly pinned: (zone: number) => boolean;
}

/** Úsek líce výsledné stěny. */
export interface NewFace {
  readonly run: number;
  readonly P: FaceRun;
  readonly ext: RunExtent;
  readonly zones: readonly CoveringZone[];
}

/** Rozepsané dělení výsledného líce (čáry a díly přibývají po úsecích původních stěn). */
export interface Draft {
  readonly dividers: Divider[];
  readonly parts: DivisionPart[];
}

const freshId = (prefix: string, used: readonly { readonly id: string }[]) => {
  let n = used.length + 1;
  while (used.some((x) => x.id === `${prefix}${n}`)) n++;
  return `${prefix}${n}`;
};

const endAt = (u: number, P: FaceRun): DividerAt => {
  const r = (x: number) => Math.max(0, Math.round(x * 10) / 10);
  return u <= P.length / 2 ? { from: 'start', d: r(u) } : { from: 'end', d: r(P.length - u) };
};

/** Svislá čára na okraji původní stěny uvnitř výsledného líce; obě stěny sdílejí jednu. */
function borderAt(out: Draft, n: NewFace, u: number): string | null {
  if (u <= EPS || u >= n.P.length - EPS) return null;
  const same = out.dividers.find(
    (d) => d.dir === 'v' && partRun(d) === n.run && Math.abs(posOf(d, n.P.length) - u) <= 1,
  );
  if (same && same.ends.every((e) => e === 'edge')) return same.id;
  const id = freshId('d', out.dividers);
  out.dividers.push({ id, ...runOf(n), dir: 'v', at: endAt(u, n.P), ends: ['edge', 'edge'] });
  return id;
}

const runOf = (n: NewFace) => (n.run > 0 ? { run: n.run } : {});
/** Odkaz na čáru nebo hranici zóny v podpisu buňky (`d1`, `z0`) → konec čáry (`d1`, `zone:0`). */
const asEnd = (key: string) => (/^z\d+$/.test(key) ? `zone:${key.slice(1)}` : key);

/** Hranice zón původní stěny na výsledném líci: tatáž hranice, nebo nová vodorovná čára; null = nad lícem. */
function boundaries(out: Draft, o: OldFace, n: NewFace, ends: readonly [string, string]): (string | null)[] {
  return o.zones.map((z, i) => {
    if (o.base) return `z${i}`;
    const top = z.top;
    if (top === null || top >= n.ext.vt - EPS || top <= n.ext.vb + EPS) return null;
    const k = n.zones.findIndex((x) => x.top !== null && Math.abs(x.top - top) <= EPS);
    if (k >= 0) return `z${k}`;
    const id = freshId('d', out.dividers);
    out.dividers.push({ id, ...runOf(n), dir: 'h', at: { from: 'floor', d: top }, ends });
    return id;
  });
}

const signature = (terms: readonly (string | null | false)[]) => terms.filter(Boolean).sort().join(' ');

/** Zóny druhé stěny jako díly – jen tam, kde by zóny první stěny daly jiný typ (nebo jiný spárořez). */
function zoneParts(
  out: Draft,
  o: OldFace,
  n: NewFace,
  sides: readonly (string | null)[],
  tops: readonly (string | null)[],
) {
  const below = zoneBands(n.zones, n.ext.vt);
  for (const b of zoneBands(o.zones, n.ext.vt)) {
    const other = below.some(
      (x) => Math.min(x.v1, b.v1) - Math.max(x.v0, b.v0) > EPS && x.typeId !== b.typeId,
    );
    if (!other && !o.pinned(b.index)) continue;
    const [lo, hi] = [tops[b.index - 1], tops[b.index]];
    const cells = [signature([...sides, lo ? `${lo}+` : null, hi ? `${hi}-` : null])];
    out.parts.push({ id: freshId('p', out.parts), typeId: b.typeId as Id | null, ...runOf(n), cells });
  }
}

/** Přenese úsek `o` původní stěny na úsek `n` výsledného líce. */
export function placeFace(out: Draft, o: OldFace, n: NewFace): void {
  const to = (u: number) => n.P.uOf(o.R.at(u).point);
  const [left, right] = [borderAt(out, n, to(0)), borderAt(out, n, to(o.R.length))];
  const sides = [left && `${left}+`, right && `${right}-`];
  const tops = boundaries(out, o, n, [left ?? 'edge', right ?? 'edge']);
  if (!o.base) zoneParts(out, o, n, sides, tops);
  const own = o.division.dividers.filter((d) => partRun(d) === o.run);
  const ids = new Map<string, string>();
  const taken: { id: string }[] = [...out.dividers];
  for (const d of own) {
    const id = taken.some((x) => x.id === d.id) ? freshId('d', [...taken, ...own]) : d.id;
    ids.set(d.id, id);
    taken.push({ id });
  }
  const endOf = (e: string, side: string | null, dir: Divider['dir']) => {
    if (e === 'edge') return dir === 'v' ? 'edge' : (side ?? 'edge');
    if (!e.startsWith('zone:')) return ids.get(e) ?? 'edge';
    const key = tops[Number(e.slice(5))];
    return key ? asEnd(key) : 'edge';
  };
  for (const d of own) {
    const { run: _r, ...rest } = d;
    const u = posOf(d, o.R.length);
    const pts = d.pts?.map((p) => {
      const at = p.u.from === 'start' ? p.u.d : p.u.from === 'end' ? o.R.length - p.u.d : null;
      return at === null ? p : { ...p, u: endAt(to(at), n.P) };
    }) as Divider['pts'];
    const at = pts ? pts[0].u : Number.isNaN(u) ? d.at : bind(d, to(u), o.R, n.P);
    const ends = [endOf(d.ends[0], left, d.dir), endOf(d.ends[1], right, d.dir)] as const;
    out.dividers.push({ ...rest, ...runOf(n), id: ids.get(d.id) as string, at, ...(pts && { pts }), ends });
  }
  for (const p of o.division.parts.filter((x) => partRun(x) === o.run)) {
    const { run: _r, ...rest } = p;
    const cells = p.cells.flatMap((sig) => {
      const terms = sig
        .split(' ')
        .filter(Boolean)
        .map((t) => moved(t, ids, tops));
      return terms.includes(null) ? [] : [signature([...terms, ...sides])];
    });
    const id = out.parts.some((x) => x.id === p.id)
      ? freshId('p', [...out.parts, ...o.division.parts])
      : p.id;
    if (cells.length) out.parts.push({ ...rest, ...runOf(n), id, cells });
  }
}

/** Strana podpisu na výsledném líci; '' = neomezuje, null = buňka tam není (nad vrškem líce). */
function moved(t: string, ids: ReadonlyMap<string, string>, tops: readonly (string | null)[]): string | null {
  const [key, sign] = [t.slice(0, -1), t.slice(-1)];
  if (!/^z\d+$/.test(key)) return ids.has(key) ? `${ids.get(key)}${sign}` : '';
  const to = tops[Number(key.slice(1))];
  return to ? `${to}${sign}` : sign === '+' ? null : '';
}
