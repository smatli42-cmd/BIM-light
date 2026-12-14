// Dělicí čáry a hranice zón jako úsečky v rovině úseku líce (u po líci, v nad čistou podlahou): přímka
// z vazby (`at`, u šikmé dva body `pts`), konce z odkazů (`ends`) – okraj, hranice zóny, jiná čára. Počítá
// se vždy znovu z modelu.
import type { Vec2 } from '../geometry/index.ts';
import type { ZoneBand } from '../covering/zones.ts';
import {
  clipParam,
  crossParam,
  lineOf,
  paramOf,
  pointAt,
  refPos,
  uEnd,
  uStart,
  type Line,
  type LineFrame,
} from './line.ts';
import type { Divider, DividerDir, DividerEnd } from './types.ts';

/** Rozměry úseku plochy: délka u, spodek a vršek v, výškové pásy zón, polohy otvorů (vazby čar). */
export interface RunExtent extends LineFrame {
  readonly bands: readonly ZoneBand[];
}

/**
 * Úsečka: svislá (`v`) v u = pos od v = a do b, vodorovná (`h`) ve v = pos od u = a do b, šikmá (`free`)
 * z `p` do `q` (pos = NaN, a = 0, b = délka). Hranice zóny má id `z<i>` a vede přes celou délku.
 * `p`, `q` = krajní body u všech směrů (p vlevo / dole).
 */
export interface Seg {
  readonly id: string;
  readonly dir: DividerDir;
  readonly pos: number;
  readonly a: number;
  readonly b: number;
  readonly p: Vec2;
  readonly q: Vec2;
}

export const EPS = 0.5;

const box = (ext: RunExtent) => ({ u0: uStart(ext), u1: uEnd(ext), v0: ext.vb, v1: ext.vt });

/** Přímka úsečky. */
export function segLine(s: Seg): Line {
  if (s.dir === 'v') return { o: { x: s.pos, y: 0 }, d: { x: 0, y: 1 } };
  if (s.dir === 'h') return { o: { x: 0, y: s.pos }, d: { x: 1, y: 0 } };
  const n = Math.hypot(s.q.x - s.p.x, s.q.y - s.p.y) || 1;
  return { o: s.p, d: { x: (s.q.x - s.p.x) / n, y: (s.q.y - s.p.y) / n } };
}

/** Úsečka z přímky a rozsahu parametru. */
function segOf(id: string, dir: DividerDir, l: Line, a: number, b: number): Seg {
  const p = pointAt(l, a);
  const q = pointAt(l, b);
  if (dir === 'v') return { id, dir, pos: l.o.x, a, b, p, q };
  if (dir === 'h') return { id, dir, pos: l.o.y, a, b, p, q };
  return { id, dir, pos: NaN, a: 0, b: b - a, p, q };
}

/** Hranice zón uvnitř úseku (bez spodku a vršku líce). */
export function zoneSegs(ext: RunExtent): Seg[] {
  return ext.bands
    .filter((b) => b.v1 > ext.vb + EPS && b.v1 < ext.vt - EPS)
    .map((b) =>
      segOf(`z${b.index}`, 'h', { o: { x: 0, y: b.v1 }, d: { x: 1, y: 0 } }, uStart(ext), uEnd(ext)),
    );
}

/** Poloha svislé / vodorovné čáry (u svislé, v vodorovné); u šikmé NaN. */
export function dividerPos(d: Divider, ext: RunExtent): number {
  return d.dir === 'free' ? NaN : refPos(d.at, ext);
}

/** Parametr konce `ref` na přímce `l` (null = okraj, odkaz chybí nebo je rovnoběžný). */
function endParam(ref: DividerEnd, l: Line, lines: ReadonlyMap<string, Line>): number | null {
  const key = ref.startsWith('zone:') ? `z${ref.slice(5)}` : ref;
  const o = lines.get(key);
  return o ? crossParam(l, o) : null;
}

/** Úsečka čáry `d` na úseku (oříznutá okraji a konci), nebo null. */
function dividerSeg(d: Divider, ext: RunExtent, lines: ReadonlyMap<string, Line>): Seg | null {
  const l = lines.get(d.id);
  if (!l) return null;
  if (d.dir !== 'free') {
    const pos = d.dir === 'v' ? l.o.x : l.o.y;
    const [min, max] = d.dir === 'v' ? [uStart(ext), uEnd(ext)] : [ext.vb, ext.vt];
    if (!(pos > min + EPS && pos < max - EPS)) return null;
  }
  const c = clipParam(l, box(ext));
  if (!c) return null;
  const p = endParam(d.ends[0], l, lines) ?? c[0];
  const q = endParam(d.ends[1], l, lines) ?? c[1];
  const a = Math.max(c[0], Math.min(p, q));
  const b = Math.min(c[1], Math.max(p, q));
  return b - a > EPS ? segOf(d.id, d.dir, l, a, b) : null;
}

/** Přímky čar a hranic zón úseku (podle id). */
export function runLines(dividers: readonly Divider[], ext: RunExtent): Map<string, Line> {
  const out = new Map<string, Line>();
  for (const z of zoneSegs(ext)) out.set(z.id, segLine(z));
  for (const d of dividers) {
    const l = lineOf(d, ext);
    if (l) out.set(d.id, l);
  }
  return out;
}

/** Úsečky čar úseku (oříznuté na úsek, bez nulové délky) a hranic zón. */
export function runSegs(dividers: readonly Divider[], ext: RunExtent): Seg[] {
  const lines = runLines(dividers, ext);
  const own = dividers.flatMap((d) => dividerSeg(d, ext, lines) ?? []);
  return [...own, ...zoneSegs(ext)];
}

/** Parametr na `l`, kde ji protne úsečka `s` (i dotykem konce), nebo null. */
export function hitParam(l: Line, s: Seg): number | null {
  const sl = segLine(s);
  const t = crossParam(l, sl);
  if (t === null) return null;
  const u = paramOf(sl, pointAt(l, t)) - paramOf(sl, s.p);
  const len = Math.hypot(s.q.x - s.p.x, s.q.y - s.p.y);
  return u >= -EPS && u <= len + EPS ? t : null;
}

/** Odkaz na čáru (nebo hranici zóny) `s` jako konec jiné čáry. */
export const endRef = (s: Seg): DividerEnd => (s.id.startsWith('z') ? `zone:${s.id.slice(1)}` : s.id);
