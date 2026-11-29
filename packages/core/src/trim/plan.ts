// Kam se prvek prodlouží a kde se ořízne (pravidla-interakce: Prodloužit a oříznout, AutoCAD EXTEND / TRIM
// „quick mode“: hranice = všechny prvky podlaží). Počítá jen s křivkami v půdorysu, stejné pro stěnu
// (referenční čára, úsečka i oblouk – základ 23) i trám (osa v půdorysu).
import { pathLength, pointAt, type Path, type PathEnd, type Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import { beyond, carrierHits, circumference, stationOf } from './station.ts';

/** Hranice = prvek a jeho křivky v půdorysu (stěna: oba líce, trám: osa). */
export interface Boundary {
  readonly elementId: Id;
  readonly curves: readonly Path[];
}

/** Průsečík blíž než tolerance ke konci prvku se nepočítá (konec už na hranici leží). */
export const TRIM_TOL = 1;

export interface ExtendHit {
  readonly end: PathEnd;
  readonly targetId: Id;
  /** Nový konec (na nosné křivce prvku). */
  readonly point: Vec2;
  /** O kolik se konec prodlouží (mm). */
  readonly distance: number;
}

/** Nejbližší hranice, kterou protne prodloužení konce `end` po nosné křivce; null = žádná. */
export function extendHit(path: Path, end: PathEnd, boundaries: readonly Boundary[]): ExtendHit | null {
  let best: ExtendHit | null = null;
  for (const b of boundaries)
    for (const curve of b.curves)
      for (const q of carrierHits(path, curve)) {
        const d = beyond(path, end, q);
        if (d > TRIM_TOL && (!best || d < best.distance))
          best = { end, targetId: b.elementId, point: q, distance: d };
      }
  return best;
}

/** Staničení průmětu bodu omezené na prvek (u oblouku bod za koncem / před začátkem k bližšímu konci). */
export function clampedStation(path: Path, at: Vec2): number {
  const l = pathLength(path);
  const s = stationOf(path, at);
  if (s >= 0 && s <= l) return s;
  if (s < 0) return 0;
  return s - l < circumference(path) - s ? l : 0;
}

/** Konec bližší k bodu (klik u konce, který se má prodloužit). */
export function nearerEnd(path: Path, at: Vec2): PathEnd {
  return clampedStation(path, at) <= pathLength(path) / 2 ? 'start' : 'end';
}

/** Hranice protínající prvek: interval staničení mezi krajními průsečíky jejích křivek. */
interface Crossing {
  readonly targetId: Id;
  readonly from: number;
  readonly to: number;
}

function crossings(path: Path, boundaries: readonly Boundary[]): Crossing[] {
  const l = pathLength(path);
  const out: Crossing[] = [];
  for (const b of boundaries) {
    const st = b.curves
      .flatMap((c) => carrierHits(path, c))
      .map((q) => stationOf(path, q))
      .filter((s) => s > TRIM_TOL && s < l - TRIM_TOL);
    if (st.length) out.push({ targetId: b.elementId, from: Math.min(...st), to: Math.max(...st) });
  }
  return out;
}

/** Nový konec po oříznutí: bod, cílová hranice a staničení. */
export interface TrimCut {
  readonly targetId: Id;
  readonly point: Vec2;
  readonly station: number;
  /** Konec hranice, který po oříznutí tvoří se zbylou částí roh L (místo T); bod je pak v rohu. */
  readonly corner?: PathEnd;
}

/**
 * Oříznutí v místě kliknutí: odstraní se část mezi nejbližšími průsečíky na obou stranách kliknutí.
 * start / end = část u konce (konec se zkrátí k hranici), middle = vyřízne se střed (prvek se rozdělí).
 * Nový konec leží na líci hranice, který je blíž k části, která zůstává.
 */
export type TrimPlan =
  | { readonly mode: 'start'; readonly cut: TrimCut }
  | { readonly mode: 'end'; readonly cut: TrimCut }
  | { readonly mode: 'middle'; readonly before: TrimCut; readonly after: TrimCut };

export type TrimResult = TrimPlan | { readonly mode: 'none' } | { readonly mode: 'inside' };

export function trimPlan(path: Path, click: Vec2, boundaries: readonly Boundary[]): TrimResult {
  const l = pathLength(path);
  const sc = clampedStation(path, click);
  const cs = crossings(path, boundaries);
  if (cs.some((c) => sc >= c.from && sc <= c.to)) return { mode: 'inside' };
  const before = cs.filter((c) => c.to < sc).sort((a, b) => b.to - a.to)[0];
  const after = cs.filter((c) => c.from > sc).sort((a, b) => a.from - b.from)[0];
  const cut = (targetId: Id, s: number): TrimCut => ({ targetId, station: s, point: pointAt(path, s / l) });
  if (before && after)
    return {
      mode: 'middle',
      before: cut(before.targetId, before.from),
      after: cut(after.targetId, after.to),
    };
  if (after) return { mode: 'start', cut: cut(after.targetId, after.to) };
  if (before) return { mode: 'end', cut: cut(before.targetId, before.from) };
  return { mode: 'none' };
}
