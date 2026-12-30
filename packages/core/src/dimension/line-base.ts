// Bod prvního líce, kterým vede kótovací čára. Měření i kresba z něj vycházejí obě, aby číslo platilo pro čáru,
// která je na výkrese (natočená stěna: vzdálenost není po celé délce stejná).
import { add, mul, pointAt, tangentAt, type Path, type Vec2 } from '../geometry/index.ts';
import { isOutlineRef, type DimRef, type LinearDimension } from './types.ts';

export const isCorner = (r: DimRef) => isOutlineRef(r) && r.vertex !== undefined;

/**
 * Bod prvního líce, od kterého se měří poloha kótovací čáry: bližší konec uložený při usazení (kóta drží
 * odsazení od stěny u toho konce), u starších kót a rohu obrysu střed líce.
 */
export function lineAnchor(fa: Path, d: LinearDimension): Vec2 {
  if (isCorner(d.refs[0])) return pointAt(fa, 0.5);
  return pointAt(fa, d.anchor === 'start' ? 0 : d.anchor === 'end' ? 1 : 0.5);
}

/** Bod kótovací čáry na (prodloužené) přímce prvního líce. */
export const lineBase = (fa: Path, d: LinearDimension): Vec2 =>
  add(lineAnchor(fa, d), mul(tangentAt(fa, 'start'), d.offset));
