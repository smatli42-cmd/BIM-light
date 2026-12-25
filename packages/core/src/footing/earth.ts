// Zemnicí pásek základů (návrh základů kap. 2, 3.10 a 4): vede v ose pasu nad základovou spárou, vývody jdou ke svodům
// hromosvodu a k rozvaděči. Model ho nenese jako prvek – půdorys, řez, popisek a výkaz ho berou odtud.
import { polygonsArea } from '../covering/polygon.ts';
import { pathLength, type Path, type Vec2 } from '../geometry/index.ts';
import { stationAt } from '../opening/along.ts';
import { stripExtentOf, type FootingSolved } from './foundation.ts';
import type { Model } from '../model/types.ts';
import type { EarthStrip } from './types.ts';

export interface SolvedEarthStrip {
  readonly strip: EarthStrip;
  /** Osa pasu mezi konci. */
  readonly path: Path;
  /** Délka v m. */
  readonly length: number;
  readonly outlets: readonly Vec2[];
}

/** „FeZn 30 × 4“. */
export const earthText = (e: EarthStrip): string => `${e.name} ${e.width} × ${e.thickness}`.trim();

/** Zemnicí pásek pasu; patka, typ bez pásku a pas celý v jiném základu ho nemají. */
export function earthStripOf(m: Model, s: FootingSolved): SolvedEarthStrip | null {
  const strip = s.type.earthStrip;
  if (!strip || s.pad || !s.bodies.some((b) => polygonsArea(b.shape) > 1)) return null;
  const { start = 0, length = Infinity } = stripExtentOf(m, s) ?? {};
  // Vývod za koncem zkráceného pasu se nekreslí.
  const shown = (s.footing.earthOutlets ?? []).filter((at) => at <= length + 0.5);
  const outlets = shown.map((at) => {
    const { point, normal } = stationAt(s.base, start + at);
    // Osa pasu může být proti čáře středu nosné vrstvy posunutá.
    const own = axisOffset(s);
    return { x: point.x + normal.x * own, y: point.y + normal.y * own };
  });
  return { strip, path: s.axis, length: pathLength(s.axis) / 1000, outlets };
}

/** O kolik je osa pasu vlevo od čáry středu nosné vrstvy (mm). */
export function axisOffset(s: FootingSolved): number {
  const { point, normal } = stationAt(s.base, 0);
  const a = s.axis.start;
  if (s.base.kind === 'line') return (a.x - point.x) * normal.x + (a.y - point.y) * normal.y;
  const near = stationAt(s.axis, 0);
  return (near.point.x - point.x) * normal.x + (near.point.y - point.y) * normal.y;
}
