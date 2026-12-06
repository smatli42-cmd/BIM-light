// Použití typů čar v generátorech na jednom místě (ČSN 01 3420, ISO 128-23; `docs/katalog-typu-car.md`).
// Generátor nikdy nepíše „dashed“ ani „dash-dot“ přímo, ale říká, co čára znamená (osa, nad řezem…).
import type { Stroke } from '../drawing/primitives.ts';
import type { LineType } from './library.ts';

export const LINE_USE = {
  /** Konstrukce nad rovinou řezu (stěna, deska, střecha, trám, otvor nad řezem): čerchovaná čára se
   * dvěma tečkami (ISO 128-2 typ 05) ve všech výkresech u všech prvků. Opraveno 2026-12-06: U1 ji
   * omylem zadala jako čerchovanou s jednou tečkou (ta je osa); zdroj skripta ČVUT FA, Jirka, PS I. */
  above: 'dash-double-dot',
  /** Skryté hrany, otvor mimo řez, otevírání čárkovaně, úrovně podlaží v řezu. */
  hidden: 'dashed',
  /** Osa prvku (trám, referenční čára stěny). */
  axis: 'dash-dot',
  /** Stopa roviny řezu mezi tlustými konci. */
  sectionPlane: 'dash-dot',
  /** Hranice (čára 1,30 m v podkroví, hranice pozemku). */
  boundary: 'dashed',
} as const satisfies Readonly<Record<string, LineType>>;

/** Číslo pera čar nad rovinou řezu – JEDINÉ místo (základ 32); skripta ČVUT FA uvádějí tlustou čáru,
 * uživatel si tloušťku ještě ověří: změna na střední / tenkou = jen toto číslo (1–7). */
export const ABOVE_PEN = 5;

/** Čára konstrukce nad rovinou řezu: barva z grafiky prvku, pero ABOVE_PEN, typ LINE_USE.above. */
export function aboveStroke(base: Pick<Stroke, 'color'>): Stroke {
  return { pen: ABOVE_PEN, color: base.color, lineType: LINE_USE.above };
}
