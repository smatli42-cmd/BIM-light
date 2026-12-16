// Ohýbaná deska skříně (atyp A3d, navrh-atyp-a3d kap. 2–3, STAV-nabytek-atyp A3d Rozhodl Code): svislý pás
// výšky `height` a tloušťky `thickness` po dráze v půdorysu (body + oblouky jako lišta A3b, nebo podle obrysu
// dílce). Dráha leží na líci `face` (výchozí vnější = vpravo od směru dráhy, strana obkladu); deska je vlevo.
// Kusy v tečných bodech: rovný úsek = deska role, oblouk = ohýbaný kus z materiálu ohybu (praxe WoodWeb:
// rovné úseky z běžné desky, oblouk z ohýbané překližky / flexi MDF). IFC IfcSystemFurnitureElement
// s IfcFixedReferenceSweptAreaSolid (obdélník t × h po IfcCompositeCurve).
import { pathSegs, type BulgePath, type PathSeg } from '../geometry/bulge-path.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { pathIn2D, type PartPathData } from './part-path.ts';
import { followPath, type PartPathFollow } from './path-follow.ts';
import type { BoardRole, Cabinet } from './types.ts';

export const BEND_KINDS = ['bendPly', 'flexMdf', 'kerf'] as const;
export type BendKind = (typeof BEND_KINDS)[number];
export const BENT_FACES = ['outer', 'center', 'inner'] as const;
export type BentFace = (typeof BENT_FACES)[number];

export const BEND_NAMES: Readonly<Record<BendKind, string>> = {
  bendPly: 'ohýbaná překližka',
  flexMdf: 'flexi MDF',
  kerf: 'nářezy',
};

/** Nejmenší poloměr podle druhu ohybu (Rozhodl Code A3d 3; průzkum kap. 1.3, nastavitelné `bend.minRadius`). */
export const BEND_MIN_RADIUS: Readonly<Record<BendKind, number>> = { bendPly: 80, flexMdf: 100, kerf: 300 };

/** Materiál ohybu z knihovny podle druhu (nářezy = deska role). */
export const BEND_MATERIAL_KEYS: Readonly<Record<BendKind, string | null>> = {
  bendPly: 'bending-ply',
  flexMdf: 'flex-mdf',
  kerf: null,
};

/** Formát desky: delší kus dostane hlášku (Rozhodl Code A3d 1). */
export const SHEET_LENGTH = 2800;

export interface BentBend {
  readonly kind: BendKind;
  /** Počet vrstev (tloušťka vrstvy = tloušťka / vrstvy). */
  readonly layers: number;
  /** Materiál ohybu; chybí = podle druhu (nářezy = materiál rovných kusů). */
  readonly materialId?: Id | null;
  /** Vlastní nejmenší poloměr (mm); chybí = BEND_MIN_RADIUS. */
  readonly minRadius?: number;
}

export interface BentBoard extends Omit<PartPathData, 'plane'> {
  /** Id v rámci skříně (o1, o2…). */
  readonly id: string;
  readonly name: string;
  /** Role pro materiál a dekor rovných kusů (výchozí panel = obkladová deska). */
  readonly role: BoardRole;
  /** Pracovní kresba dráhy v okně Editoru 2D (blok účelu Dráha lišty). */
  readonly pathBlockId?: Id;
  /** Dráha podle obrysu dílce (živě); chybí = body path + arcs. */
  readonly follow?: PartPathFollow;
  /** Spodek pásu od spodku skříně a výška (mm). */
  readonly z: number;
  readonly height: number;
  readonly thickness: number;
  /** Líc, na kterém leží dráha; chybí = vnější. */
  readonly face?: BentFace;
  /** Materiál rovných kusů; chybí = podle role. */
  readonly materialId?: Id | null;
  readonly bend: BentBend;
  /** tangent = kusy v tečných bodech (výchozí), none = celý pás ohýbaný. */
  readonly split?: 'tangent' | 'none';
  /** Nejdelší kus: delší se rozdělí na stejné díly; chybí = jen hláška nad formát desky. */
  readonly maxPiece?: number;
}

export const BENT_PREFIX = 'bent:';
export const bentSolidId = (id: string, piece: number) => `${BENT_PREFIX}${id}:${piece}`;

/** Další volné id ohýbané desky. */
export function nextBentId(c: Cabinet): string {
  const used = new Set((c.bentBoards ?? []).map((p) => p.id));
  let i = 1;
  while (used.has(`o${i}`)) i++;
  return `o${i}`;
}

/** Dráha desky v půdorysu: podle obrysu dílce (živě), jinak uložené body. */
export function bentPath(c: Cabinet, b: BentBoard): BulgePath {
  const f = b.follow && followPath(c, b.follow);
  if (f) return f;
  const p = pathIn2D(b);
  return { points: p.points, bulges: p.bulges, closed: p.closed };
}

/** Odsazení vnějšího a vnitřního líce od dráhy (vlevo kladné; deska leží vlevo od vnějšího líce). */
export function faceOffsets(b: Pick<BentBoard, 'face' | 'thickness'>): { outer: number; inner: number } {
  const t = b.thickness;
  const face = b.face ?? 'outer';
  if (face === 'center') return { outer: -t / 2, inner: t / 2 };
  return face === 'inner' ? { outer: -t, inner: 0 } : { outer: 0, inner: t };
}

/** Kus ohýbané desky: úsek dráhy od s0 do s1. */
export interface BentPiece {
  readonly index: number;
  readonly kind: 'straight' | 'bent';
  readonly s0: number;
  readonly s1: number;
  /** Délka po dráze (líc `face`) a po vnějším / vnitřním líci (mm). */
  readonly length: number;
  readonly outer: number;
  readonly inner: number;
  /** Poloměr dráhy a středový úhel (°) ohýbaného kusu s jedním obloukem; jinak null. */
  readonly radius: number | null;
  readonly angle: number | null;
  /** Nejmenší poloměr líce na kusu (ohyb); null = bez oblouku. */
  readonly minFaceRadius: number | null;
  readonly materialId: Id | null;
  readonly warnings: readonly string[];
}

const r1 = (v: number) => Math.round(v * 10) / 10;

/** Délka úseku na líci odsazeném o off vlevo. */
const lenAt = (s: PathSeg, off: number) =>
  s.arc ? Math.max(0, s.arc.radius - Math.sign(s.arc.sweep) * off) * Math.abs(s.arc.sweep) : s.length;

/** Skupiny úseků: rovné navazující úsečky dohromady, každý oblouk zvlášť; split none = vše jeden kus. */
function groupSegs(segs: readonly PathSeg[], split: 'tangent' | 'none'): PathSeg[][] {
  if (split === 'none') return segs.length ? [[...segs]] : [];
  const out: PathSeg[][] = [];
  for (const s of segs) {
    const last = out.at(-1)?.at(-1);
    const straightOn = last && !last.arc && !s.arc && Math.abs(cross(last, s)) < 1e-6 && dotDir(last, s) > 0;
    if (straightOn) (out.at(-1) as PathSeg[]).push(s);
    else out.push([s]);
  }
  return out;
}

const dir = (s: PathSeg) => {
  const l = Math.hypot(s.b.x - s.a.x, s.b.y - s.a.y) || 1;
  return { x: (s.b.x - s.a.x) / l, y: (s.b.y - s.a.y) / l };
};
const cross = (a: PathSeg, b: PathSeg) => dir(a).x * dir(b).y - dir(a).y * dir(b).x;
const dotDir = (a: PathSeg, b: PathSeg) => dir(a).x * dir(b).x + dir(a).y * dir(b).y;

/** Materiál rovných kusů a ohybu. */
export function bentMaterials(c: Cabinet, b: BentBoard): { straight: Id | null; bent: Id | null } {
  const straight = b.materialId !== undefined ? b.materialId : (c.roles[b.role]?.materialId ?? null);
  const bent = b.bend.materialId ?? (b.bend.kind === 'kerf' ? straight : null);
  return { straight, bent };
}

export const bendLimit = (b: BentBoard) => b.bend.minRadius ?? BEND_MIN_RADIUS[b.bend.kind];

/** Kusy ohýbané desky (po dělení na formát `maxPiece`). */
export function bentPieces(c: Cabinet, b: BentBoard): BentPiece[] {
  const segs = pathSegs(bentPath(c, b)).filter((s) => s.length > 1e-6);
  const off = faceOffsets(b);
  const mats = bentMaterials(c, b);
  const out: BentPiece[] = [];
  let s = 0;
  for (const g of groupSegs(segs, b.split ?? 'tangent')) {
    const length = g.reduce((a, x) => a + x.length, 0);
    const arcs = g.filter((x) => x.arc);
    const bent = (b.split ?? 'tangent') === 'none' || arcs.length > 0;
    const faceR = arcs.flatMap((x) => [off.outer, off.inner].map((o) => lenRadius(x, o)));
    const minR = faceR.length ? Math.min(...faceR) : null;
    const one = arcs.length === 1 && g.length === 1 ? arcs[0]?.arc : null;
    const parts = b.maxPiece && b.maxPiece > 0 ? Math.max(1, Math.ceil(length / b.maxPiece - 1e-9)) : 1;
    for (let k = 0; k < parts; k++) {
      const share = 1 / parts;
      const warnings: string[] = [];
      if (minR !== null && minR < bendLimit(b) - 1e-6)
        warnings.push(
          `poloměr R ${Math.round(minR)} pod mezí materiálu (${BEND_NAMES[b.bend.kind]} R ${bendLimit(b)})`,
        );
      if (!b.maxPiece && length > SHEET_LENGTH + 1e-6)
        warnings.push(`kus ${Math.round(length)} delší než formát desky ${SHEET_LENGTH}`);
      out.push({
        index: out.length,
        kind: bent ? 'bent' : 'straight',
        s0: s + length * share * k,
        s1: s + length * share * (k + 1),
        length: r1(length * share),
        outer: r1(g.reduce((a, x) => a + lenAt(x, off.outer), 0) * share),
        inner: r1(g.reduce((a, x) => a + lenAt(x, off.inner), 0) * share),
        radius: one ? r1(one.radius) : null,
        angle: one ? r1((Math.abs(one.sweep) * 180) / Math.PI / parts) : null,
        minFaceRadius: minR === null ? null : r1(minR),
        materialId: bent ? mats.bent : mats.straight,
        warnings,
      });
    }
    s += length;
  }
  return out;
}

/** Poloměr líce odsazeného o off vlevo (oblouk). */
const lenRadius = (s: PathSeg, off: number) =>
  s.arc ? s.arc.radius - Math.sign(s.arc.sweep) * off : Number.POSITIVE_INFINITY;

/** Hlášky ohýbaných desek skříně (dílec zůstane – Rozhodl Code A3d 3). */
export function bentWarnings(m: Model, c: Cabinet): string[] {
  return (c.bentBoards ?? []).flatMap((b) => {
    const lost =
      b.follow && !followPath(c, b.follow) ? [`${b.name}: dílec ${b.follow.boardId} pro dráhu chybí`] : [];
    const bad =
      b.bend.materialId && !m.materials[b.bend.materialId] ? [`${b.name}: materiál ohybu chybí`] : [];
    return [...lost, ...bad, ...bentPieces(c, b).flatMap((p) => p.warnings.map((w) => `${b.name}: ${w}`))];
  });
}
