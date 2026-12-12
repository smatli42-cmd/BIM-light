// Vnitřní obložení střešního okna (pokyn uživatele 2026-12-12, Rozhodl Code 49): samostatný díl typu
// s materiálem a tloušťkou (výchozí sádrokarton 12,5 mm, jinak třeba dřevo 18 mm). Čtyři desky podél ostění
// od spodního líce rámu po vnitřní líc skladby; vnitřní líc desky = vnější líc rámu (deska zajede do drážky
// rámu), střecha se pod ostěním prořízne o tloušťku desky dál – skladba střechy pod obložením neprosvítá
// (3D, řez). Boční desky jdou přes rohy, horní a dolní mezi nimi. Jen výpočet.
import type { Vec3 } from '../covering/frame.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { dot3, solve, type Plane3 } from '../roof/plane3.ts';
import type { Cut } from '../roof/holes.ts';
import type { ConvexSolid } from '../section/convex-solids.ts';
import type { SlabOpening } from '../slab-opening/types.ts';
import { outward } from '../window/solid-geom.ts';
import type { FillPart } from '../window/solids.ts';
import type { RoofWindowLining, WindowType } from '../window/types.ts';
import { roofOpeningBody, type RoofOpeningBody } from './body.ts';
import { roofPoint, roofWindowType } from './frame.ts';
import { DEFAULT_LINING } from './lining-default.ts';

export { DEFAULT_LINING };

const FALLBACK_COLOR = '#ecebe6';

/** Obložení typu (chybí = sádrokarton 12,5 mm). */
export const liningOf = (t: WindowType | undefined): RoofWindowLining => t?.roof?.lining ?? DEFAULT_LINING;

/** Materiál obložení: zadaný, jinak Sádrokarton z knihovny v projektu (null = projekt ho nemá). */
export function liningMaterial(model: Model, l: RoofWindowLining): Id | null {
  if (l.materialId && model.materials[l.materialId]) return l.materialId;
  return Object.values(model.materials).find((m) => m.source?.itemId === 'plasterboard')?.id ?? null;
}

const planeOf = (k: Cut): Plane3 => ({ n: { x: k.n.x, y: k.n.y, z: k.n.z ?? 0 }, k: k.c });
const moved = (k: Cut, d: number): Cut => ({ n: k.n, c: k.c + d });

/** Hexaedr ze tří dvojic rovin (w, deska, boky) jako konvexní těleso; null = roviny se neprotnou. */
function hexa(w: readonly Plane3[], p: readonly Plane3[], s: readonly Plane3[]): ConvexSolid | null {
  const at = (i: number, j: number, k: number) => solve(w[i] as Plane3, p[j] as Plane3, s[k] as Plane3);
  const c = [
    at(0, 0, 0),
    at(0, 1, 0),
    at(0, 1, 1),
    at(0, 0, 1),
    at(1, 0, 0),
    at(1, 1, 0),
    at(1, 1, 1),
    at(1, 0, 1),
  ];
  if (c.some((x) => !x)) return null;
  const v = c as Vec3[];
  const q = (a: number, b: number, d: number, e: number) => [v[a], v[b], v[d], v[e]] as Vec3[];
  return {
    faces: [q(0, 1, 2, 3), q(7, 6, 5, 4), q(0, 4, 5, 1), q(1, 5, 6, 2), q(2, 6, 7, 3), q(3, 7, 4, 0)],
  };
}

/**
 * Desky obložení (dolní, pravá, horní, levá) z tělesa otvoru: vnitřní líc = rovina ostění posunutá o spáru
 * k rámu, vnější líc o tloušťku dál (= řez střechy pod rámem, body.ts).
 */
export function liningBoards(b: RoofOpeningBody, thickness: number): ConvexSolid[] {
  const f = b.frame;
  const wPlane = (w: number): Plane3 => ({ n: f.n, k: dot3(f.n, roofPoint(f, 0, 0, w)) });
  const w = [wPlane(f.offsets[0] ?? 0), wPlane(f.w0)];
  const inner = b.liningFaces;
  const outer = inner.map((k) => moved(k, thickness));
  return inner.flatMap((k, i) => {
    const side = i % 2 === 1;
    const lim = side ? outer : inner;
    const a = lim[(i + 3) % 4] as Cut;
    const c = lim[(i + 1) % 4] as Cut;
    const board = hexa(w, [planeOf(k), planeOf(outer[i] as Cut)], [planeOf(a), planeOf(c)]);
    return board ? [board] : [];
  });
}

export interface RoofWindowLiningSolids {
  readonly materialId: Id | null;
  readonly color: string;
  readonly boards: ConvexSolid[];
}

/** Obložení okna `o` (null = okno nemá výplň, hostitele nebo tloušťka je 0). */
export function roofWindowLining(model: Model, o: SlabOpening): RoofWindowLiningSolids | null {
  const b = roofOpeningBody(model, o);
  const l = liningOf(roofWindowType(model, o));
  if (!b || !o.fill || l.thickness <= 0) return null;
  const materialId = liningMaterial(model, l);
  const color = (materialId && model.materials[materialId]?.color) || FALLBACK_COLOR;
  return { materialId, color, boards: liningBoards(b, l.thickness) };
}

/** Těleso jako díl pro 3D: trojúhelníky stěn (vějíř) a hrany obrysu stěn. */
export function convexPart(role: FillPart['role'], color: string, x: ConvexSolid): FillPart {
  const mesh: number[] = [];
  const edges: number[] = [];
  const xyz = (p: Vec3) => [p.x, p.y, p.z];
  for (const f of x.faces) {
    for (let i = 1; i + 1 < f.length; i++)
      mesh.push(...xyz(f[0] as Vec3), ...xyz(f[i] as Vec3), ...xyz(f[i + 1] as Vec3));
    f.forEach((p, i) => edges.push(...xyz(p), ...xyz(f[(i + 1) % f.length] as Vec3)));
  }
  // Plochy ven (3D kreslí jen přední stranu – obráceně by vnitřní líc desky chyběl a prosvítala střecha).
  return { role, color, opacity: 1, mesh: outward(mesh), edges };
}

/** Obložení jako díly 3D (prázdné bez obložení). */
export function roofWindowLiningParts(model: Model, o: SlabOpening): FillPart[] {
  const l = roofWindowLining(model, o);
  return l ? l.boards.map((x) => convexPart('lining', l.color, x)) : [];
}
