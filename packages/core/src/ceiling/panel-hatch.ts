// Vzorek dělení plochy: kroužky děrované desky v pohledu na strop a zmenšené vzorky do legendy (návrh podhledů P9). Tvar je
// šrafa, barvu a pero dává položka `ceiling.tiles`.
import type { PlanePolygon } from '../covering/polygon.ts';
import { entry, lines, marks, type Hatch } from '../hatch/types.ts';
import { boxOf } from './level-box.ts';
import { insidePolys, ringsOf } from './segments.ts';
import type { CeilingPanel } from './types.ts';

const pattern = entry('povrchy');

/** Kroužek a rozteč děrované desky v pohledu i ve 3D (mm): značka, skutečné díry by v měřítku splynuly. */
export const HOLE_SIGN = { size: 44, pitch: 160 } as const;

/**
 * Šrafa plochy v pohledu; kazety a lamely mají místo ní spáry (panel-grid.ts). Šrafa výkresu se kreslí v mm na papíře,
 * značka má pevnou velikost v modelu, proto se dělí měřítkem.
 */
export function panelHatch(p: CeilingPanel | undefined, scale: number): Hatch | null {
  if (p?.kind !== 'perforated') return null;
  const [size, pitch] = [HOLE_SIGN.size / scale, HOLE_SIGN.pitch / scale];
  return pattern(0, 'hatch.derovana-deska', 'Děrovaná deska', {
    families: [marks('circle', size, pitch, pitch, 0)],
  });
}

/** Vzorek do legendy v mm na papíře. */
const SWATCHES: Readonly<Record<CeilingPanel['kind'], Hatch>> = {
  tile: pattern(0, 'hatch.vzorek-kazety', 'Kazety', { families: [lines(0, 1.9), lines(90, 1.9)] }),
  slat: pattern(0, 'hatch.vzorek-lamely', 'Lamely', { families: [lines(0, 0.95)] }),
  perforated: pattern(0, 'hatch.vzorek-derovani', 'Děrovaná deska', {
    families: [marks('circle', 0.8, 1.9, 1.9, 0)],
  }),
};
export const panelSwatch = (p: CeilingPanel): Hatch => SWATCHES[p.kind];

/** Kroužky děrované desky jako šestiúhelníky v rastru značky (3D); kroužek přes kraj desky se vynechá. */
export function holeMarks(area: readonly PlanePolygon[]): PlanePolygon[] {
  const { size, pitch } = HOLE_SIGN;
  const b = boxOf(ringsOf(area).flat());
  const count = (from: number, to: number) => Math.max(0, Math.floor((to - from) / pitch));
  const [nx, ny] = [count(b.x0, b.x1), count(b.y0, b.y1)];
  const first = (from: number, to: number, n: number) => (from + to - (n - 1) * pitch) / 2;
  const [x0, y0] = [first(b.x0, b.x1, nx), first(b.y0, b.y1, ny)];
  return Array.from({ length: nx * ny }, (_, i) => {
    const c = { x: x0 + (i % nx) * pitch, y: y0 + Math.floor(i / nx) * pitch };
    return Array.from({ length: 6 }, (_, k) => ({
      x: c.x + (size / 2) * Math.cos((k * Math.PI) / 3),
      y: c.y + (size / 2) * Math.sin((k * Math.PI) / 3),
    }));
  })
    .filter((outer) => outer.every((p) => insidePolys(p, area)))
    .map((outer) => ({ outer, holes: [] }));
}
