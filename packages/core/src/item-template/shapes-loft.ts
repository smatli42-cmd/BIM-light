// Přechod mezi obrysy (navrh-3d-tvary 5.1, 5.5, T3): tělo WC, sedátko, mýdlenka; s prohlubní (T4, shapes-hollow.ts)
// vana, umyvadlo, dřez. Obrysy s různým počtem bodů se převzorkují na stejný počet, který si odpovídá
// (mesh/ring-sample.ts), a spojí se stěnou. Uzavřené z konstrukce; chyby s cestou obrysu.
import type { Vec3 } from '../covering/frame.ts';
import type { TriMesh } from '../mesh/index.ts';
import type { EdgeMark, LoftShape } from './custom-types.ts';
import { filletRings } from './loft-fillet.ts';
import { arcRings, loftMesh, markEnds, ringOf, type LoftRing } from './loft-mesh.ts';
import { endOf, filletOf, mm, sectionRows } from './loft-sections.ts';
import type { Row } from './loft-wall.ts';
import { placeOn, type ShapeCtx } from './shape-context.ts';
import { hollowRings } from './shapes-hollow.ts';
import { shellCavity, type Cavity } from './loft-shell.ts';

/** Výchozí počet bodů obrysu přechodu (navrh-3d-tvary 8, bod 11). */
export const LOFT_SEGMENTS = 64;

/** Zaoblení konců stěny a názvy polí pro hlášku; vyznačené hrany krajních obrysů. */
interface Ends {
  readonly base: number;
  readonly rim: number;
  readonly names: readonly [string, string];
  readonly first?: EdgeMark | undefined;
  readonly last?: EdgeMark | undefined;
}

/** Vnější stěna se zaobleným spodkem a okrajem: prstence od prvního obrysu k poslednímu. */
export function outside(rows: readonly Row[], o: Ends, c: ShapeCtx) {
  const { base, rim, names } = o;
  const at = `${c.path}.shape`;
  const height = Math.abs((rows.at(-1) as Row).w - (rows[0] as Row).w);
  if (base + rim > height + 1e-6) {
    const message = `zaoblení ${mm(base)} + ${mm(rim)} mm je víc než výška přechodu ${mm(height)} mm`;
    c.issues.push({ path: `${at}.${rim ? names[1] : names[0]}`, message });
    return null;
  }
  const top = endOf(rows, rim, true, `${at}.${names[1]}`, c);
  const low = top && endOf([...top.rows].reverse(), base, true, `${at}.${names[0]}`, c);
  if (!top || !low) return null;
  const rings: LoftRing[] = [
    ...arcRings(low.arc).reverse(),
    ...[...low.rows].reverse().map(ringOf),
    ...arcRings(top.arc),
  ];
  // Hrana zaobleného konce leží tam, kde oblouk přejde do roviny.
  return filletRings(markEnds(rings, o.first, o.last), c);
}

/** Síť přechodu; u skořepiny i dutina, která se z ní odečte. */
export interface LoftSolid {
  readonly mesh: TriMesh;
  readonly cavity?: Cavity;
}

/** Síť přechodu; null = chyba (nahlášená s cestou). */
export function loft(o: Vec3, s: LoftShape, c: ShapeCtx): LoftSolid | null {
  const n = Math.ceil((s.segments ?? LOFT_SEGMENTS) / 4) * 4;
  const at = `${c.path}.shape`;
  const start = filletOf(s.baseFillet, `${at}.baseFillet`, c);
  const end = filletOf(s.rimFillet, `${at}.rimFillet`, c);
  if (start === null || end === null) return null;
  const rows = sectionRows(s.sections, `${at}.sections`, { n, smooth: !!s.smooth, start, end }, c);
  const names = ['baseFillet', 'rimFillet'] as const;
  const marks = { first: s.sections[0]?.edge, last: s.sections.at(-1)?.edge };
  const shell = rows && outside(rows, { base: start, rim: end, names, ...marks }, c);
  if (!rows || !shell) return null;
  const place = (p: Vec3) => placeOn(o, s.axis, p.x, p.y, p.z);
  const all = s.hollow
    ? hollowRings({ ...s, hollow: s.hollow }, { outer: rows, shell, base: start, rim: end, n }, c)
    : { rings: shell, own: null, rims: [] };
  if (!all) return null;
  const mesh = loftMesh(all.rings, place, all);
  if (!s.shell) return { mesh };
  const cavity = shellCavity({ outer: shell, inner: all.own, shell: s.shell }, place, c);
  return cavity && { mesh, cavity };
}
