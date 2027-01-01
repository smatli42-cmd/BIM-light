// Výměry šikmé střechy (STAV-strechy P3, akceptační list 1–4): plocha každé roviny ve skutečném sklonu
// rozdělená na část nad stavbou a přesah (hranice přesahu typu, roof-overhang/edges.ts), podbití okapu
// a štítu a délky hran s klempířským prvkem podle druhu (hřebenáč, nároží, úžlabí, okap, štít).
import type { Vec3 } from '../covering/frame.ts';
import { difference, planePolygon, polygonsArea } from '../covering/polygon.ts';
import type { Vec2 } from '../geometry/index.ts';
import type { Model } from '../model/types.ts';
import { insideEdge, overhangEdges, overhangOffset } from '../roof-overhang/edges.ts';
import { overhangStrips, slideStrips, stripCuts } from '../roof-overhang/strips.ts';
import { roofSoffits } from '../roof-overhang/soffit.ts';
import { roofHoleOutlines } from '../roof/holes.ts';
import type { RoofLineKind } from '../roof/lines.ts';
import { roofGeometry, type RoofGeometry } from '../roof/planes.ts';
import type { Gutter, Roof } from '../roof/types.ts';
import { roofWindowPlaneHoles } from '../roof-window/cut.ts';
import { signedArea } from '../slab/geometry.ts';
import type { HalfSpace } from '../slab-roof/joint.ts';
import { endedAreas, endedLines, overlapPairs } from '../roof/overlap-zones.ts';
import { freeLines } from './joined.ts';
import { openRoofLines } from './open-lines.ts';

export interface RoofPlaneArea {
  readonly plane: number;
  readonly slope: number;
  /** Plochy v m² ve skutečném sklonu bez otvorů (vikýř, komín, střešní okno): celá rovina, nad stavbou, přesah. */
  readonly area: number;
  readonly main: number;
  readonly overhang: number;
  /** Podbití (m², spodní líc). */
  readonly soffitEave: number;
  readonly soffitGable: number;
}

export interface RoofLineLength {
  readonly kind: RoofLineKind;
  /** Délka v m (3D, v referenční rovině). */
  readonly length: number;
  /** Klempířský prvek podle druhu hrany. */
  readonly element: string;
}

export const ROOF_LINE_NAMES: Readonly<Record<RoofLineKind, string>> = {
  eave: 'okap',
  gable: 'štít',
  ridge: 'hřeben',
  hip: 'nároží',
  valley: 'úžlabí',
};

const ELEMENT: Readonly<Record<RoofLineKind, string>> = {
  eave: 'Okapnice',
  gable: 'Závětrná lišta',
  ridge: 'Hřebenáč',
  hip: 'Nárožní hřebenáč',
  valley: 'Úžlabní plech',
};

/** Název žlabu ve výkazu: „Žlab půlkruhový 125“. */
export const gutterName = (g: Gutter) => `Žlab ${g.shape === 'box' ? 'hranatý' : 'půlkruhový'} ${g.size}`;

/** Ořez mnohoúhelníku polorovinou n · q ≥ k (Sutherland–Hodgman). */
function clipHalf(poly: readonly Vec2[], h: HalfSpace): Vec2[] {
  const s = (p: Vec2) => h.n.x * p.x + h.n.y * p.y - h.k;
  const out: Vec2[] = [];
  poly.forEach((a, i) => {
    const b = poly[(i + 1) % poly.length] as Vec2;
    const [sa, sb] = [s(a), s(b)];
    if (sa >= 0) out.push(a);
    if (sa >= 0 !== sb >= 0) {
      const t = sa / (sa - sb);
      out.push({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
    }
  });
  return out;
}

/** Plocha rovinného mnohoúhelníku v prostoru (m²). */
export function area3(pts: readonly Vec3[]): number {
  let [x, y, z] = [0, 0, 0];
  pts.forEach((p, i) => {
    const q = pts[(i + 1) % pts.length] as Vec3;
    x += p.y * q.z - p.z * q.y;
    y += p.z * q.x - p.x * q.z;
    z += p.x * q.y - p.y * q.x;
  });
  return Math.hypot(x, y, z) / 2 / 1e6;
}

/** Půdorysná plocha mnohoúhelníku uvnitř otvorů (mm²); překryté otvory se počítají jednou. */
function holeArea(poly: readonly Vec2[], holes: readonly (readonly Vec2[])[]): number {
  if (!holes.length || poly.length < 3) return 0;
  const whole = planePolygon(poly);
  return Math.max(0, polygonsArea(whole) - polygonsArea(difference(whole, holes)));
}

/** Plochy rovin střechy po zónách a podbití. */
export function roofPlaneAreas(
  model: Model,
  roof: Roof,
  geo: RoofGeometry = roofGeometry(model, roof),
): RoofPlaneArea[] {
  const offset = overhangOffset(model, roof);
  const soffits = roofSoffits(model, roof, geo);
  const open = roofHoleOutlines(model, roof.id);
  const pairs = overlapPairs(model, roof, geo);
  return geo.planes.map((p) => {
    // Kde přesah nad nižší střechou skončil (R2812-7), střecha není – stejně jako v otvoru.
    const windows = roofWindowPlaneHoles(model, roof.id, p.edge);
    const holes = [...open, ...windows, ...endedAreas(pairs, p.edge, p.polygon)];
    const sloped = (plan: number) => plan / p.normal.z / 1e6;
    const area = p.area / 1e6 - sloped(holeArea(p.polygon, holes));
    const { eave, gable } = overhangEdges(geo, p.edge, roof.joinRoof?.edge);
    const keep = [...eave, ...gable].flatMap((i) => (geo.edges[i] ? [insideEdge(geo.edges[i], offset)] : []));
    const strips = overhangStrips(geo, p.edge);
    const body = slideStrips(
      p.polygon,
      stripCuts(geo, strips, (_, e) => insideEdge(e, offset).k),
    );
    const inner = keep.reduce<Vec2[]>((poly, h) => clipHalf(poly, h), body);
    const main =
      inner.length < 3 ? 0 : Math.min(area, sloped(Math.abs(signedArea(inner)) - holeArea(inner, holes)));
    const soffit = (kind: 'eave' | 'gable') =>
      soffits
        .filter((s) => s.plane === p.edge && s.soffit === kind && !s.back)
        .reduce((sum, s) => sum + area3(s.bottom), 0);
    return {
      plane: p.edge,
      slope: p.slope,
      area,
      main,
      overhang: area - main,
      soffitEave: soffit('eave'),
      soffitGable: soffit('gable'),
    };
  });
}

/** Hrany střechy s délkou a klempířským prvkem (okap se žlabem typu = žlab); napojená hrana vikýře mezi ně nepatří. */
export function roofLineLengths(
  model: Model,
  roof: Roof,
  geo: RoofGeometry = roofGeometry(model, roof),
): RoofLineLength[] {
  const gutter = model.roofTypes[roof.typeId]?.edgeProfiles?.gutter;
  const pairs = overlapPairs(model, roof, geo);
  // Nižší rovina u mezištítu lištu nemá, nad ní přesahuje vyšší; dosednutí přesahu není úžlabí.
  // Okap přerušený vikýřem v líci fasády se počítá jen tam, kde je.
  const lines = openRoofLines(
    model,
    roof,
    freeLines(
      model,
      roof,
      geo,
      endedLines(pairs, geo.lines).filter((l) => !l.abut && !l.overlap),
    ),
  );
  return lines.map((l) => ({
    kind: l.kind,
    length: Math.hypot(l.b.x - l.a.x, l.b.y - l.a.y, l.b.z - l.a.z) / 1000,
    element: l.kind === 'eave' && gutter ? gutterName(gutter) : ELEMENT[l.kind],
  }));
}
