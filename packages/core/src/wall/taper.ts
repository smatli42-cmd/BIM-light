// Lichoběžníková stěna (Archicad Geometrie stěny „lichoběžníková“, STAV-steny-tvar): přímá stěna, jejíž
// proměnná vrstva mění tloušťku lineárně od začátku ke konci. Každá hranice vrstvy je pak přímka s offsetem
// lineárním po délce: o(s) = o0 + (o1 − o0) · s / L. Tady jsou pomocné výpočty pro všechny, kdo potřebují
// líc nebo hranici vrstvy jako čáru (místnosti, povrchy, popisky, kóty).
import { add, leftNormal, mul, norm, offsetPath, pathLength, sub, type Path } from '../geometry/index.ts';
import type { Model } from '../model/types.ts';
import { variableLayerIndex } from '../wall-type/composition.ts';
import { bandAt, bandThickness, DEFAULT_CUT_HEIGHT, type CrossSection } from './layers.ts';
import { wallSection } from './queries.ts';
import type { Wall, WallTaper } from './types.ts';

/** Úsečka mezi offsetem `o0` na začátku a `o1` na konci přímé referenční čáry. */
export function slantedLine(path: Path, o0: number, o1: number): Path {
  const n = leftNormal(norm(sub(path.end, path.start)));
  return { kind: 'line', start: add(path.start, mul(n, o0)), end: add(path.end, mul(n, o1)) };
}

/**
 * Čára rovnoběžná s referenční čárou (u lichoběžníkové stěny šikmá) v offsetu, který vybere `pick`
 * z příčného řezu: `wallLine(m, w, (s) => s.faces.opp)` = protilehlý líc.
 */
export function wallLine(
  model: Model,
  wall: Wall,
  pick: (s: CrossSection) => number,
  cutHeight = DEFAULT_CUT_HEIGHT,
): Path {
  const o0 = pick(wallSection(model, wall, cutHeight, 0));
  if (!wall.taper || wall.path.kind === 'arc') return offsetPath(wall.path, o0);
  return slantedLine(wall.path, o0, pick(wallSection(model, wall, cutHeight, 1)));
}

/** Offset vybrané hranice ve vzdálenosti `s` mm od začátku (lineárně mezi konci). */
export function wallOffsetAt(
  model: Model,
  wall: Wall,
  s: number,
  pick: (sec: CrossSection) => number,
  cutHeight = DEFAULT_CUT_HEIGHT,
): number {
  const len = pathLength(wall.path) || 1;
  return pick(wallSection(model, wall, cutHeight, s / len));
}

/** Podíl délky (0..1) pro vzdálenost `s` od začátku. */
export const fracAt = (wall: Wall, s: number): number => s / (pathLength(wall.path) || 1);

/** Pás typu v rovině řezu, podle kterého se zadávají celkové tloušťky (bez lichoběžníku). */
function cutBand(model: Model, wall: Pick<Wall, 'typeId' | 'height'>) {
  const type = model.wallTypes[wall.typeId];
  if (!type) throw new Error(`Typ stěny ${wall.typeId} neexistuje`);
  return bandAt(type, DEFAULT_CUT_HEIGHT - wall.height.baseOffset);
}

/**
 * Celkové tloušťky na začátku a na konci → tloušťky proměnné vrstvy (data `taper`). Null = obě tloušťky
 * jsou tloušťka typu (stěna je zase rovná). Vyhodí chybu, když by proměnná vrstva neměla kladnou tloušťku.
 */
export function taperFromTotals(
  model: Model,
  wall: Pick<Wall, 'typeId' | 'height'>,
  start: number,
  end: number,
): WallTaper | null {
  const band = cutBand(model, wall);
  const total = bandThickness(band);
  if (Math.abs(start - total) < 1e-6 && Math.abs(end - total) < 1e-6) return null;
  const variable = band.layers[variableLayerIndex(band)]?.thickness ?? 0;
  const rest = total - variable;
  const t = { start: start - rest, end: end - rest };
  if (t.start <= 0 || t.end <= 0)
    throw new Error(`Tloušťka musí být větší než stálé vrstvy skladby (${Math.round(rest)} mm)`);
  return t;
}

/** Celková tloušťka stěny na začátku a na konci (v rovině řezu). */
export function wallThicknesses(model: Model, wall: Wall): { start: number; end: number } {
  return {
    start: wallSection(model, wall, DEFAULT_CUT_HEIGHT, 0).thickness,
    end: wallSection(model, wall, DEFAULT_CUT_HEIGHT, 1).thickness,
  };
}

/** Tloušťka proměnné vrstvy v místě `u` (0..1; bez lichoběžníku podle typu). */
export function variableAt(model: Model, wall: Wall, u: number): number {
  if (wall.taper) return wall.taper.start + (wall.taper.end - wall.taper.start) * u;
  const band = cutBand(model, wall);
  return band.layers[variableLayerIndex(band)]?.thickness ?? 0;
}
