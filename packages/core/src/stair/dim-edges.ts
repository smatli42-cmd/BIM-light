// Hrany schodiště pro kóty v půdorysu (K5, navrh-schodiste-2 část 5.1 „kóty v půdorysu“): kóta odkazuje na
// schodiště a číslo hrany (odkaz obrysu `stair`, jako trám a 2D kresba), poloha se počítá vždy ze stopy –
// změna schodiště kótu posune (základ 4). Číslo hrany = zóna × STAIR_DIM_STRIDE + hrana v zóně, takže přidaná
// nebo ubraná zóna na konci nepřečísluje hrany ostatních zón (Rozhodl Code 140).
// Rameno: 0 = nástupní hrana (první podstupnice), 1 = výstupní hrana, 2… úseky levého okraje, 16… pravého.
// Podesta: hrana i obrysu (bod i → bod i + 1); podesta `auto` bere obrys z kostry.
import { dist, type Vec2 } from '../geometry/index.ts';
import type { Model } from '../model/types.ts';
import { isArcFlight, isRiserOnly, type StairFlightZone } from './footprint.ts';
import { stairGeometryOf } from './geometry.ts';
import type { Stair } from './types.ts';

export const STAIR_DIM_STRIDE = 32;
const RIGHT = 16;

export interface StairDimEdge {
  readonly edge: number;
  readonly start: Vec2;
  readonly end: Vec2;
  /** Zóna stopy a druh hrany (pro popis a výběr kót). */
  readonly zone: number;
  readonly role: 'start' | 'end' | 'left' | 'right' | 'landing';
}

const seg = (a: Vec2 | undefined, b: Vec2 | undefined) =>
  a && b && dist(a, b) >= 1 ? { start: a, end: b } : null;

function flightEdges(z: StairFlightZone, zone: number): StairDimEdge[] {
  const base = zone * STAIR_DIM_STRIDE;
  const out: StairDimEdge[] = [];
  const push = (k: number, role: StairDimEdge['role'], s: ReturnType<typeof seg>) => {
    if (s) out.push({ edge: base + k, zone, role, ...s });
  };
  const [l, r] = [z.left, z.right];
  push(0, 'start', seg(l[0], r[0]));
  push(1, 'end', seg(l[l.length - 1], r[r.length - 1]));
  // Okraje po oblouku nejsou úsečky – kótuje se jen nástupní a výstupní hrana (Rozhodl Code 141).
  if (isArcFlight(z) || isRiserOnly(z)) return out;
  for (let i = 0; i + 1 < Math.min(l.length, RIGHT - 1); i++) push(2 + i, 'left', seg(l[i], l[i + 1]));
  for (let i = 0; i + 1 < Math.min(r.length, RIGHT + 1); i++) push(RIGHT + i, 'right', seg(r[i], r[i + 1]));
  return out;
}

const hasAuto = (s: Stair) => s.footprint.some((z) => z.kind === 'landing' && z.outline === 'auto');

/**
 * Hrany schodiště jsou známé: bez podesty `auto` vždy, s ní jen když schodiště jde postavit. Přechodně
 * neplatné schodiště (např. po změně výšky) kóty na podestě nesmaže (kontrola K5a).
 */
export function stairDimEdgesKnown(model: Model, s: Stair): boolean {
  return !hasAuto(s) || typeof stairGeometryOf(model, s) !== 'string';
}

/** Všechny kótovatelné hrany schodiště (podesty `auto` chybí, když schodiště nejde postavit). */
export function stairDimEdges(model: Model, s: Stair): StairDimEdge[] {
  const auto = hasAuto(s);
  const g = auto ? stairGeometryOf(model, s) : null;
  const landings = !g || typeof g === 'string' ? [] : g.skeleton.landings;
  const out = s.footprint.flatMap((z, zone) => {
    if (z.kind === 'flight') return flightEdges(z, zone);
    const outline = z.outline === 'auto' ? landings.find((l) => l.zone === zone)?.outline : z.outline;
    if (!outline) return [];
    return outline.slice(0, STAIR_DIM_STRIDE).flatMap((a, i) => {
      const e = seg(a, outline[(i + 1) % outline.length]);
      return e ? [{ edge: zone * STAIR_DIM_STRIDE + i, zone, role: 'landing' as const, ...e }] : [];
    });
  });
  return out;
}

/** Hrana s číslem `edge`, nebo null (zóna ani hrana už není). */
export function stairDimEdge(model: Model, s: Stair, edge: number): { start: Vec2; end: Vec2 } | null {
  const e = stairDimEdges(model, s).find((x) => x.edge === edge);
  return e ? { start: e.start, end: e.end } : null;
}
