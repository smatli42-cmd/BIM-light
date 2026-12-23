// Výřez a jemnost snímku podle výkresu (navrh-situace 6.1): uživatel volí, pro který výkres podklad je, čísla spočítá
// program. Víc než 12,5 cm na bod ČÚZK nemá, na jeden dotaz dá nejvýš 4096 bodů.
import type { JtskBox, JtskPoint } from '../terrain/types.ts';

export type SiteSheetKey = 'c1' | 'c2' | 'c3';
export interface SiteSheet {
  readonly key: SiteSheetKey;
  readonly mark: string;
  readonly name: string;
  readonly scale: number;
  /** Výřez v m: list A3 na šířku bez okrajů v měřítku výkresu. */
  readonly width: number;
  readonly depth: number;
  /** Velikost bodu snímku (m). */
  readonly pixel: number;
}

export const SITE_SHEETS: readonly SiteSheet[] = [
  { key: 'c1', mark: 'C.1', name: 'širší vztahy', scale: 2000, width: 780, depth: 554, pixel: 0.5 },
  { key: 'c2', mark: 'C.2', name: 'katastrální situace', scale: 500, width: 195, depth: 138, pixel: 0.125 },
  { key: 'c3', mark: 'C.3', name: 'koordinační situace', scale: 200, width: 113, depth: 80, pixel: 0.125 },
];

export const boxAround = ([e, n]: JtskPoint, s: Pick<SiteSheet, 'width' | 'depth'>): JtskBox => ({
  x0: e - s.width / 2,
  y0: n - s.depth / 2,
  x1: e + s.width / 2,
  y1: n + s.depth / 2,
});

export const photoSize = (s: Pick<SiteSheet, 'width' | 'depth' | 'pixel'>) => ({
  w: Math.min(4096, Math.round(s.width / s.pixel)),
  h: Math.min(4096, Math.round(s.depth / s.pixel)),
});

/** Bajtů JPEG na bod snímku (změřeno 23. 12. 2026: Praha 0,17 až 0,36). */
const BYTES_PER_POINT = 0.36;
/** Přírůstek projektu (B): snímek uložený v textu (o třetinu větší) a parcely asi 1 kB na kus, 13 na hektar. */
export function backdropBytes(s: SiteSheet, photo: boolean, parcels: boolean): number {
  const { w, h } = photoSize(s);
  const area = (s.width * s.depth) / 10_000;
  return (photo ? w * h * BYTES_PER_POINT : 0) + (parcels ? Math.max(20, area * 13) * 1000 : 0);
}

/** Bod snímku na papíře (mm); od 0,5 mm je snímek při čtení výkresu neostrý. */
export const dotOnPaper = (s: Pick<SiteSheet, 'pixel' | 'scale'>): number => (s.pixel * 1000) / s.scale;
export const SHARP_DOT = 0.5;
