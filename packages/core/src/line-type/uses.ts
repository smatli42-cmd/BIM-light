// Použití typů čar v generátorech na jednom místě (ČSN 01 3420, ISO 128-23; `docs/katalog-typu-car.md`).
// Generátor nikdy nepíše „dashed“ ani „dash-dot“ přímo, ale říká, co čára znamená (osa, nad řezem…).
import type { LineType } from './library.ts';

export const LINE_USE = {
  /** Konstrukce nad rovinou řezu (stěna, deska, střecha, trám, otvor nad řezem); čerchovaně
   * ve všech výkresech u všech prvků (změněno 2026-12-06 rozhodnutím uživatele U1, dřív čárkovaně). */
  above: 'dash-dot',
  /** Skryté hrany, otvor mimo řez, otevírání čárkovaně, úrovně podlaží v řezu. */
  hidden: 'dashed',
  /** Osa prvku (trám, referenční čára stěny). */
  axis: 'dash-dot',
  /** Stopa roviny řezu mezi tlustými konci. */
  sectionPlane: 'dash-dot',
  /** Hranice (čára 1,30 m v podkroví, hranice pozemku). */
  boundary: 'dashed',
} as const satisfies Readonly<Record<string, LineType>>;
