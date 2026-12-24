// Výřez a jemnost snímku podle výkresu (navrh-situace 6.1): uživatel volí, pro který výkres podklad je, čísla spočítá
// program. Víc než 12,5 cm na bod ČÚZK nemá, na jeden dotaz dá nejvýš 4096 bodů.
import type { SheetFormat } from '../sheet/types.ts';
import type { JtskBox, JtskPoint } from '../terrain/types.ts';

export type SiteSheetKey = 'c1' | 'c2' | 'c3';
export interface SiteSheet {
  readonly key: SiteSheetKey;
  readonly mark: string;
  readonly name: string;
  /** Název výkresu a pohledu: „Katastrální situace“. */
  readonly title: string;
  readonly format: SheetFormat;
  readonly scale: number;
  /** Výřez v m: list bez okrajů v měřítku výkresu. */
  readonly width: number;
  readonly depth: number;
  /** O kolik m je střed výřezu na východ od středu stavby, aby stavba nebyla pod razítkem. */
  readonly shift: number;
  /** Velikost bodu snímku a topografické mapy (m). */
  readonly pixel: number;
  readonly mapPixel: number;
}

const A3: SheetFormat = { key: 'A3', landscape: true };
const A2: SheetFormat = { key: 'A2', landscape: true };
export const SITE_SHEETS: readonly SiteSheet[] = [
  { key: 'c1', mark: 'C.1', name: 'širší vztahy', title: 'Širší vztahy', format: A3, scale: 2000, width: 780, depth: 554, shift: 108, pixel: 0.5, mapPixel: 0.35 },
  { key: 'c2', mark: 'C.2', name: 'katastrální situace', title: 'Katastrální situace', format: A3, scale: 500, width: 195, depth: 138.5, shift: 27, pixel: 0.125, mapPixel: 0.1 },
  { key: 'c3', mark: 'C.3', name: 'koordinační situace', title: 'Koordinační situace', format: A2, scale: 200, width: 113, depth: 80, shift: 10.8, pixel: 0.125, mapPixel: 0.1 },
]; // prettier-ignore

export const siteSheetOf = (key: SiteSheetKey): SiteSheet =>
  SITE_SHEETS.find((s) => s.key === key) as SiteSheet;

/** Výřez kolem středu stavby. */
export const boxAround = (
  [e, n]: JtskPoint,
  s: Pick<SiteSheet, 'width' | 'depth'> & { readonly shift?: number },
): JtskBox => {
  const mid = e + (s.shift ?? 0);
  return {
    x0: mid - s.width / 2,
    y0: n - s.depth / 2,
    x1: mid + s.width / 2,
    y1: n + s.depth / 2,
  };
};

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
