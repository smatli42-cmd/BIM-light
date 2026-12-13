// Formáty listů a rámeček (návrh výkresových listů 3.7): tabulka formátů jsou data, okraje 20 mm vlevo
// (na vazbu) a 10 mm ostatní. Skládané formáty A4×n mají výšku A4 na šířku a šířku n × 210 mm (ČSN EN ISO 5457).
import type { Sheet, SheetFormat, SheetFrame } from './types.ts';

export interface FormatDef {
  readonly key: string;
  readonly label: string;
  /** Rozměr na výšku (kratší strana × delší); skládané A4×n jen naležato. */
  readonly short: number;
  readonly long: number;
  /** Jen naležato (skládané formáty). */
  readonly landscapeOnly?: boolean;
}

export const SHEET_FORMATS: readonly FormatDef[] = [
  { key: 'A4', label: 'A4', short: 210, long: 297 },
  { key: 'A3', label: 'A3', short: 297, long: 420 },
  { key: 'A2', label: 'A2', short: 420, long: 594 },
  { key: 'A1', label: 'A1', short: 594, long: 841 },
  { key: 'A0', label: 'A0', short: 841, long: 1189 },
  { key: 'A4x3', label: 'A4×3', short: 297, long: 630, landscapeOnly: true },
  { key: 'A4x4', label: 'A4×4', short: 297, long: 840, landscapeOnly: true },
  { key: 'A4x5', label: 'A4×5', short: 297, long: 1050, landscapeOnly: true },
  { key: 'A4x6', label: 'A4×6', short: 297, long: 1260, landscapeOnly: true },
];
export const CUSTOM_FORMAT = 'custom';
export const DEFAULT_FORMAT: SheetFormat = { key: 'A3', landscape: true };

/** Okraje rámečku (mm): vlevo na vazbu, ostatní. */
export const FRAME_MARGIN = { left: 20, other: 10 } as const;

/** Výchozí rámeček: okraje podle FRAME_MARGIN, pero z grafiky listu, ořez zapnutý. */
export const DEFAULT_FRAME: SheetFrame = {
  top: FRAME_MARGIN.other,
  bottom: FRAME_MARGIN.other,
  left: FRAME_MARGIN.left,
  right: FRAME_MARGIN.other,
  trimMarks: true,
};

/** Rámeček výkresu: uložené hodnoty, chybějící výchozí. */
export const sheetFrame = (sheet: Pick<Sheet, 'frame'> | null | undefined): SheetFrame => ({
  ...DEFAULT_FRAME,
  ...sheet?.frame,
});

export const formatDef = (key: string): FormatDef | undefined => SHEET_FORMATS.find((f) => f.key === key);

export interface Size {
  readonly width: number;
  readonly height: number;
}

/** Rozměr listu (mm); neznámý formát = A3 naležato. */
export function paperSize(f: SheetFormat): Size {
  if (f.key === CUSTOM_FORMAT && f.width && f.height) return { width: f.width, height: f.height };
  const d = formatDef(f.key) ?? (SHEET_FORMATS[1] as FormatDef);
  const landscape = f.landscape || !!d.landscapeOnly;
  return landscape ? { width: d.long, height: d.short } : { width: d.short, height: d.long };
}

/** Obdélník (mm na papíře, počátek vlevo dole). */
export interface Rect {
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
}

/** Vnitřek rámečku: list bez okrajů (`fr` = rámeček výkresu, chybí = výchozí). */
export function frameRect(f: SheetFormat, fr: SheetFrame = DEFAULT_FRAME): Rect {
  const s = paperSize(f);
  return { x: fr.left, y: fr.bottom, w: s.width - fr.left - fr.right, h: s.height - fr.bottom - fr.top };
}

/** Text formátu do razítka: „A3“, „A4×3“, vlastní „420×297“. */
export function formatLabel(f: SheetFormat): string {
  const d = formatDef(f.key);
  if (d) return d.label;
  const s = paperSize(f);
  return `${s.width}×${s.height}`;
}
