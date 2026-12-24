// Vrstvy stěny v příčném řezu: kde leží líce a hranice vrstev vůči referenční čáře.
// Offset = vzdálenost v mm doleva od směru kreslení (záporná = doprava).
import { fail } from '../commands/types.ts';
import { variableLayerIndex } from '../wall-type/composition.ts';
import type { HeightBand, ReferenceLine, Wall, WallFace, WallLayer, WallTaper, WallType } from './types.ts';

/** Výchozí výška roviny řezu půdorysu nad podlažím (rozhodnutí 2). */
export const DEFAULT_CUT_HEIGHT = 1000;

/** Pořadí pásu, který protíná rovina řezu (výška nad spodkem stěny). */
export function bandIndexAt(type: WallType, heightAboveBase: number): number {
  let top = 0;
  for (const [i, band] of type.bands.entries()) {
    if (band.height === null) return i;
    top += band.height;
    if (heightAboveBase < top) return i;
  }
  return Math.max(0, type.bands.length - 1);
}

/** Pás s pořadím `index`. */
export const bandOfType = (type: WallType, index: number): HeightBand =>
  type.bands[index] ?? fail('invalid', `Typ stěny ${type.name} nemá žádný pás`);

/** Pás, který protíná rovina řezu (výška nad spodkem stěny). */
export const bandAt = (type: WallType, heightAboveBase: number): HeightBand =>
  bandOfType(type, bandIndexAt(type, heightAboveBase));

export const bandThickness = (band: HeightBand): number => band.layers.reduce((s, l) => s + l.thickness, 0);

/** Vzdálenost referenční čáry od referenční strany svazku vrstev. */
export function referenceDepth(band: HeightBand, ref: ReferenceLine): number {
  if (ref === 'face') return 0;
  if (ref === 'axis') return bandThickness(band) / 2;
  if (ref === 'opp-face') return bandThickness(band);
  let depth = 0;
  for (const layer of band.layers) {
    if (layer.function === 'core') return depth;
    depth += layer.thickness;
  }
  return 0;
}

/** Vzdálenost vnitřního líce jádra od referenční strany; pás bez jádra má 0 (rovná se vnitřním lícem). */
const coreStart = (band: HeightBand): number => (band.layers.length ? referenceDepth(band, 'core-face') : 0);

/**
 * Posun pásu vůči hlavnímu (nejvyššímu) pásu typu: jádra stojí nad sebou, `offset` pás vysune ven (+) nebo
 * zasune dovnitř (−). Kladný směr = od referenční strany ke straně tloušťky.
 */
export const bandShift = (main: HeightBand, band: HeightBand): number =>
  main === band ? 0 : coreStart(main) - coreStart(band) + (band.offset ?? 0);

/** O kolik je vnější líc pásu za vnějším lícem hlavního pásu (ustoupení soklu, záporné = vystupuje). */
export const bandRecess = (main: HeightBand, band: HeightBand): number =>
  bandThickness(main) - bandThickness(band) - bandShift(main, band);

export interface LayerSpan {
  readonly layer: WallLayer;
  /** Offset hranice na referenční straně. */
  readonly from: number;
  /** Offset hranice na straně tloušťky. */
  readonly to: number;
}

export interface CrossSection {
  readonly thickness: number;
  readonly faces: Readonly<Record<WallFace, number>>;
  readonly layers: readonly LayerSpan[];
}

/**
 * Pás lichoběžníkové stěny v místě `u` (0 = začátek, 1 = konec referenční čáry): proměnná vrstva má
 * tloušťku lineárně mezi `taper.start` a `taper.end` (STAV-steny-tvar).
 */
export function taperedBand(band: HeightBand, taper: WallTaper | undefined, u: number): HeightBand {
  if (!taper) return band;
  const idx = variableLayerIndex(band);
  const t = taper.start + (taper.end - taper.start) * Math.max(0, Math.min(1, u));
  return { ...band, layers: band.layers.map((l, i) => (i === idx ? { ...l, thickness: t } : l)) };
}

/** Další pás lichoběžníkové stěny: jeho proměnná vrstva se mění o tolik, o kolik ta v hlavním pásu. */
function taperedLike(
  band: HeightBand,
  main: HeightBand,
  taper: WallTaper | undefined,
  u: number,
): HeightBand {
  if (!taper) return band;
  const nominal = (b: HeightBand) => b.layers[variableLayerIndex(b)]?.thickness ?? 0;
  const d = nominal(band) - nominal(main);
  const at = (t: number) => Math.max(1, t + d);
  return taperedBand(band, { start: at(taper.start), end: at(taper.end) }, u);
}

/**
 * Příčný řez stěny pro daný pás: offsety líců, osy a hranic vrstev. U lichoběžníkové stěny v místě `u`
 * (podíl délky referenční čáry, výchozí začátek). `main0` = hlavní pás typu: referenční čára patří jemu.
 */
export function crossSection(
  wall: Pick<Wall, 'side' | 'referenceLine' | 'taper'>,
  band0: HeightBand,
  u = 0,
  main0: HeightBand = band0,
): CrossSection {
  const main = taperedBand(main0, wall.taper, u);
  const band = main0 === band0 ? main : taperedLike(band0, main0, wall.taper, u);
  const s = wall.side === 'left' ? 1 : -1;
  const t = bandThickness(band);
  const d = referenceDepth(main, wall.referenceLine) - bandShift(main, band);
  const at = (depth: number) => s * (depth - d);
  const layers: LayerSpan[] = [];
  let depth = 0;
  for (const layer of band.layers) {
    layers.push({ layer, from: at(depth), to: at(depth + layer.thickness) });
    depth += layer.thickness;
  }
  return { thickness: t, faces: { ref: at(0), opp: at(t), axis: at(t / 2) }, layers };
}
