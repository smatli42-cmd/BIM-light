// Plovoucí volba u bodu kreslení uhýbá kurzoru (standard ručního kreslení 2.18, pokyn uživatele 2026-12-16):
// stojí na opačné straně kotvy (posledního bodu), než je kurzor, takže nezakryje směr kreslení a kurzor přes
// ni nejede. Když se kurzor ke kotvě přiblíží (je „u volby“), zůstane stát – dá se na ni kliknout. Jedno
// pravidlo pro všechny plovoucí volby u bodu (volba úseku řetězu, další podobné); tracker jde s kurzorem sám.
import type { Vec2 } from '@bim-light/core';

/** Mezera mezi kotvou a okrajem volby (px). */
export const DODGE_GAP = 14;

export interface DodgeInput {
  /** Kotva (poslední bod) na obrazovce. */
  readonly anchor: Vec2;
  /** Kurzor na obrazovce (null = mimo plochu). */
  readonly cursor: Vec2 | null;
  /** Rozměr volby (px). */
  readonly size: Vec2;
  /** Rozměr plochy (px) – volba zůstane uvnitř. */
  readonly room: Vec2;
  /** Předchozí poloha (levý horní roh), když kurzor je u volby. */
  readonly last: Vec2 | null;
}

const clamp = (v: number, lo: number, hi: number) => Math.min(Math.max(v, lo), Math.max(lo, hi));

/** Poloměr kolem kotvy, ve kterém volba stojí (kurzor míří na ni): vzdálenost jejího vzdáleného rohu. */
export const holdRadius = (size: Vec2) => DODGE_GAP + Math.hypot(size.x, size.y);

/** Levý horní roh volby: na opačné straně kotvy než kurzor, uvnitř plochy. Čistá funkce (testovatelná). */
export function dodgeCursor(p: DodgeInput): Vec2 {
  const { anchor: a, cursor: c, size, room } = p;
  // Kurzor u kotvy nebo mimo plochu (= nad volbou samotnou): volba stojí, dá se kliknout.
  if (p.last && (!c || Math.hypot(c.x - a.x, c.y - a.y) < holdRadius(size))) return p.last;
  // Bez kurzoru (nebo v kotvě) nad kotvou vlevo – jako dřív.
  const away =
    c && Math.hypot(a.x - c.x, a.y - c.y) > 1 ? { x: a.x - c.x, y: a.y - c.y } : { x: -0.5, y: -1 };
  const l = Math.hypot(away.x, away.y);
  const d = { x: away.x / l, y: away.y / l };
  const reach = DODGE_GAP + Math.abs(d.x) * (size.x / 2) + Math.abs(d.y) * (size.y / 2);
  const center = { x: a.x + d.x * reach, y: a.y + d.y * reach };
  return {
    x: clamp(center.x - size.x / 2, 0, room.x - size.x),
    y: clamp(center.y - size.y / 2, 0, room.y - size.y),
  };
}

/** Obdélník volby obsahuje bod? (test: kurzor nesmí být „pod“ volbou). */
export const covers = (topLeft: Vec2, size: Vec2, p: Vec2) =>
  p.x >= topLeft.x && p.x <= topLeft.x + size.x && p.y >= topLeft.y && p.y <= topLeft.y + size.y;
