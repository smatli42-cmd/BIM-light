// Popis velikosti modelové šrafy (navrh-povrchove-srafy 4.1): dílec, nebo rozteč čar; kreslicí šrafa v mm na papíře.
import type { Hatch } from '@bim-light/core';

/** Popis dílce nebo rozteče: „dílec 140 × 4000 mm“. */
export function hatchSize(h: Hatch): string {
  const m = h.module;
  if (m) return `dílec ${m.width} × ${m.height} mm${m.joint ? `, spára ${m.joint}` : ''}`;
  const lines = h.families.flatMap((f) => (f.kind === 'lines' ? [f.spacing] : []));
  if (h.units === 'model' && lines.length) return `rozteč ${Math.min(...lines)} mm`;
  return 'kreslicí (mm na papíře)';
}
