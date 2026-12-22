// Přechod mezi obrysy (navrh-3d-tvary 5.1, 5.5, T3): tělo WC, sedátko, mýdlenka; s prohlubní (T4, shapes-hollow.ts)
// vana, umyvadlo, dřez. Obrysy s různým počtem bodů se převzorkují na stejný počet, který si odpovídá
// (mesh/ring-sample.ts), a spojí se stěnou. Uzavřené z konstrukce; chyby s cestou obrysu.
import type { Vec3 } from '../covering/frame.ts';
import type { TriMesh } from '../mesh/index.ts';
import type { LoftShape } from './custom-types.ts';
import { arcRings, loftMesh, ringOf, type LoftRing } from './loft-mesh.ts';
import { endOf, filletOf, mm, sectionRows } from './loft-sections.ts';
import type { Row } from './loft-wall.ts';
import { placeOn, type ShapeCtx } from './shape-context.ts';
import { hollowRings } from './shapes-hollow.ts';

/** Výchozí počet bodů obrysu přechodu (navrh-3d-tvary 8, bod 11). */
export const LOFT_SEGMENTS = 64;

/** Vnější stěna se zaobleným spodkem a okrajem: prstence od prvního obrysu k poslednímu. */
function outside(s: LoftShape, rows: readonly Row[], base: number, rim: number, c: ShapeCtx) {
  const at = `${c.path}.shape`;
  const height = Math.abs((rows.at(-1) as Row).w - (rows[0] as Row).w);
  if (base + rim > height + 1e-6) {
    const message = `zaoblení ${mm(base)} + ${mm(rim)} mm je víc než výška přechodu ${mm(height)} mm`;
    c.issues.push({ path: `${at}.${rim ? 'rimFillet' : 'baseFillet'}`, message });
    return null;
  }
  const top = endOf(rows, rim, true, `${at}.rimFillet`, c);
  const low = top && endOf([...top.rows].reverse(), base, true, `${at}.baseFillet`, c);
  if (!top || !low) return null;
  const rings: LoftRing[] = [
    ...arcRings(low.arc).reverse(),
    ...[...low.rows].reverse().map(ringOf),
    ...arcRings(top.arc),
  ];
  // Hrana zaobleného konce leží tam, kde oblouk přejde do roviny.
  return markEnds(rings, !!s.sections[0]?.edge, !!s.sections.at(-1)?.edge);
}

/** Vyznačené hrany krajních obrysů na krajní prstence (i po zaoblení). */
export const markEnds = (rings: readonly LoftRing[], first: boolean, last: boolean): LoftRing[] =>
  rings.map((r, i) => ((i === 0 && first) || (i === rings.length - 1 && last) ? { ...r, edge: true } : r));

/** Síť přechodu; null = chyba (nahlášená s cestou). */
export function loft(o: Vec3, s: LoftShape, c: ShapeCtx): TriMesh | null {
  const n = Math.ceil((s.segments ?? LOFT_SEGMENTS) / 4) * 4;
  const at = `${c.path}.shape`;
  const start = filletOf(s.baseFillet, `${at}.baseFillet`, c);
  const end = filletOf(s.rimFillet, `${at}.rimFillet`, c);
  if (start === null || end === null) return null;
  const rows = sectionRows(s.sections, `${at}.sections`, { n, smooth: !!s.smooth, start, end }, c);
  const shell = rows && outside(s, rows, start, end, c);
  if (!rows || !shell) return null;
  const place = (p: Vec3) => placeOn(o, s.axis, p.x, p.y, p.z);
  if (!s.hollow) return loftMesh(shell, place);
  const all = hollowRings({ ...s, hollow: s.hollow }, { outer: rows, shell, base: start, rim: end, n }, c);
  return all && loftMesh(all.rings, place, all);
}
