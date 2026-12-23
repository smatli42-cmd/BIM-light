// Barvy exportu: barevně beze změny, nebo černobíle – čáry a texty černě, výplně šedě podle světlosti. Bílá zůstane
// bílá (výplň přes kresbu pod ní, papír).
import type { PdfColors } from '../sheet/export-plan.ts';

/** Světlost barvy 0–1 (váhy ITU-R BT.601 jako převod na šedou v tiskárnách). */
export function lightness(color: string): number {
  const m = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(color.trim());
  if (!m) return 0;
  const [r, g, b] = [1, 2, 3].map((i) => parseInt(m[i] as string, 16) / 255) as [number, number, number];
  return 0.299 * r + 0.587 * g + 0.114 * b;
}

const WHITE = 0.995;

export interface PdfPalette {
  line(color: string): string;
  fill(color: string): string;
}

const same = (c: string) => c;

const gray = (c: string) => {
  const v = Math.round(lightness(c) * 255)
    .toString(16)
    .padStart(2, '0');
  return `#${v}${v}${v}`;
};

export const palette = (colors: PdfColors): PdfPalette =>
  colors === 'color'
    ? { line: same, fill: same }
    : { line: (c) => (lightness(c) > WHITE ? '#ffffff' : '#000000'), fill: gray };
