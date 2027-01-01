// Tělesa vrstev střechy (3D a řez): každá rovina × každá vrstva skladby = hranol mezi dvěma rovnoběžnými
// plochami (odsazení kolmo k referenční rovině). Vrcholy plochy v odsazení d = průsečík roviny s hranicemi
// v témže odsazení: sousední rovina (nároží, hřeben, úžlabí – spoj v ose úhlu), štít (svislá rovina za
// přesahem) a okap podle úhlu řezu (svisle, kolmo k rovině, vodorovně v úrovni horního líce na okapu).
import type { Id } from '../ids/index.ts';
import { boxRoofCuts, cutRoofByBoxes } from '../beam-box/roof-cut.ts';
import type { Model } from '../model/types.ts';
import type { Vec3 } from '../covering/frame.ts';
import type { EdgeLine } from './edge-lines.ts';
import { gableAt } from './bounds.ts';
import { roofGeometry, type RoofBound, type RoofGeometry, type RoofPlane } from './planes.ts';
import { roofLayerOffsets, roofLayers } from './queries.ts';
import { triangulate } from './triangulate.ts';
import { cutRoofSolids, roofHoles } from './holes.ts';
import { liningHoles } from './cheek-strips.ts';
import { cutRoofWindows } from '../roof-window/cut.ts';
import { cutAtJoins, cutAtMainJoints } from './join-cut.ts';
import { fillMainHole, landOnMain } from './join-hole.ts';
import { cutAtRidgeJoins } from './join-ridge.ts';
import { cutOverlaps } from './overlap-cut.ts';
import { dormerBound, roofJoinPair, type RoofJoinPair } from './join.ts';
import { dot3, solve, type Plane3 } from './plane3.ts';
import type { Roof } from './types.ts';
import { clipRoofSolid, roofClips } from '../slab-roof/roof-clip.ts';
import { trimOverhang } from '../roof-overhang/clips.ts';
import { planeOf } from '../wall-roof/underside.ts';

export interface RoofSolid {
  readonly elementId: Id;
  readonly materialId: Id;
  readonly core: boolean;
  /** Hrana obrysu, ze které rovina vychází. */
  readonly plane: number;
  readonly layer: number;
  /** Spodní a horní plocha vrstvy (stejný počet vrcholů, proti směru hodin v půdorysu). */
  readonly bottom: readonly Vec3[];
  readonly top: readonly Vec3[];
  /** Díl vrstvy „jen krokve“ v přesahu (roof-overhang/rafters.ts): okap = pás dřeva, štít = krajní krokev. */
  readonly rafter?: 'eave' | 'gable';
}

/** Hrana obrysu napojená zlomem na jinou střechu (Join Roof, join.ts). */
interface JoinFace {
  readonly edge: number;
  readonly pair: RoofJoinPair;
}

/** Náhradní hranice roviny (napojení vikýře v hřebeni, join-ridge.ts); null = běžná hranice. */
export type BoundOverride = (p: RoofPlane, b: RoofBound, d: number) => Plane3 | null;

class Planes {
  constructor(
    readonly geo: RoofGeometry,
    readonly cut: Roof['eaveCut'],
    readonly topD: number,
    readonly join: JoinFace | null = null,
    readonly over: BoundOverride | null = null,
  ) {}

  face(i: number, d: number): Plane3 {
    const p = this.geo.planes.find((q) => q.edge === i) as RoofPlane;
    const e = this.geo.edges[i] as EdgeLine;
    return { n: p.normal, k: dot3(p.normal, { x: e.a.x, y: e.a.y, z: this.geo.refZ + e.lift }) + d };
  }

  eave(p: RoofPlane): Plane3 {
    const e = this.geo.edges[p.edge] as EdgeLine;
    const k = e.c - e.overhang;
    const E = { x: e.n.x * k, y: e.n.y * k, z: p.eaveZ };
    if (this.cut === 'horizontal') return { n: { x: 0, y: 0, z: 1 }, k: p.eaveZ + this.topD / p.normal.z };
    if (this.cut === 'perpendicular') {
      const s = Math.hypot(e.n.x, e.n.y, e.tan);
      const u = { x: e.n.x / s, y: e.n.y / s, z: e.tan / s };
      return { n: u, k: dot3(u, E) };
    }
    return { n: { x: e.n.x, y: e.n.y, z: 0 }, k };
  }

  bound(p: RoofPlane, b: RoofBound, d: number): Plane3 {
    const o = this.over?.(p, b, d);
    if (o) return o;
    if (b.kind === 'eave') return this.eave(p);
    if (b.kind === 'plane') return b.overlap ? this.landing(p, b.plane, d) : this.face(b.plane, d);
    if (this.join && b.edge === this.join.edge) return dormerBound(this.join.pair, d);
    const { n, k } = gableAt(this.geo, b);
    return { n: { x: n.x, y: n.y, z: 0 }, k };
  }

  /**
   * Konec přesahu štítu na sousední rovině j (fronta R1224-1): plocha v odsazení d dosedne na horní líc skladby
   * té roviny, ne na svou vrstvu v ní – jinak se vrstvy v klínu prostupují. Plocha, která je pod horním lícem až
   * k okapu roviny j, skončí v rovině jejího okapu (před ním už žádná krytina není).
   */
  landing(p: RoofPlane, j: number, d: number): Plane3 {
    const top = this.face(j, this.topD);
    const other = this.geo.planes.find((q) => q.edge === j);
    const e = this.geo.edges[p.edge] as EdgeLine;
    const x = solve(this.face(p.edge, d), top, { n: { x: e.d.x, y: e.d.y, z: 0 }, k: 0 });
    if (!other || !x) return top;
    const eave = this.eave(other);
    return dot3(eave.n, x) < eave.k ? eave : top;
  }

  /**
   * Roh okapu mezi rovinou p a sousední rovinou j (nároží / úžlabí končí v rohu obrysu okapu): při různých
   * sklonech je nároží odsazené vrstvy posunuté i vodorovně a okap každé roviny ho protne jinde. Obě roviny
   * proto vezmou týž bod – střed mezi oběma průsečíky na nároží vrstvy (symetrické, spoj bez mezery).
   */
  eaveCorner(p: RoofPlane, j: number, d: number): Vec3 | null {
    const other = this.geo.planes.find((q) => q.edge === j);
    if (!other) return null;
    const own = this.face(p.edge, d);
    const theirs = this.face(j, d);
    const a = solve(own, theirs, this.eave(p));
    const b = solve(own, theirs, this.eave(other));
    return a && b ? { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, z: (a.z + b.z) / 2 } : null;
  }

  /** Plocha roviny p v odsazení d (kolmo, mm). */
  surface(p: RoofPlane, d: number): Vec3[] {
    const n = p.polygon.length;
    const own = this.face(p.edge, d);
    return p.polygon.map((v, k) => {
      const bin = p.bounds[(k + n - 1) % n] as RoofBound;
      const bout = p.bounds[k] as RoofBound;
      const pair =
        bin.kind === 'plane' && bout.kind === 'eave'
          ? bin.plane
          : bout.kind === 'plane' && bin.kind === 'eave'
            ? bout.plane
            : null;
      // Společný roh jen v rohu obrysu okapu (bod leží i na okapové čáře sousední roviny).
      const oe = pair !== null ? this.geo.edges[pair] : undefined;
      const j = oe && Math.abs(oe.n.x * v.x + oe.n.y * v.y - (oe.c - oe.overhang)) < 1 ? pair : null;
      const x =
        (j !== null ? this.eaveCorner(p, j, d) : null) ??
        solve(own, this.bound(p, bin, d), this.bound(p, bout, d));
      const far = [bin, bout].some((b) => b.kind === 'plane' && b.overlap);
      const lim = far ? Number.POSITIVE_INFINITY : Math.max(2000, 20 * Math.abs(d));
      if (x && Math.hypot(x.x - v.x, x.y - v.y) < lim) return x;
      return { x: v.x, y: v.y, z: v.z + d / p.normal.z };
    });
  }
}

/** Napojení hrany zlomem na jinou střechu; null = napojení neplatí. */
function joinFace(model: Model, roof: Roof): JoinFace | null {
  const pair = roofJoinPair(model, roof);
  return pair && roof.joinRoof ? { edge: roof.joinRoof.edge, pair } : null;
}

export function roofSolids(
  model: Model,
  roof: Roof,
  geo: RoofGeometry = roofGeometry(model, roof),
  over: BoundOverride | null = null,
): RoofSolid[] {
  const layers = roofLayers(model, roof);
  const D = roofLayerOffsets(layers);
  const pl = new Planes(geo, roof.eaveCut, D.at(-1) ?? 0, joinFace(model, roof), over);
  // Napojený strop podkroví (slab-roof/): společné vrstvy roviny nad ním skončí v pokosu (víc těles jedné vrstvy).
  const clips = roofClips(model, roof.id);
  // Kaslík na trám v lomu podhledu vyřízne spodní vrstvy zdola (beam-box/roof-cut.ts).
  const boxes = boxRoofCuts(model, roof.id);
  return geo.planes.flatMap((p) => {
    const surf = D.map((d) => pl.surface(p, d));
    const face = boxes.length ? planeOf(surf[0] as Vec3[]) : null;
    return layers.flatMap((l, k) =>
      clipRoofSolid(clips, {
        elementId: roof.id,
        materialId: l.materialId,
        core: l.function === 'core',
        plane: p.edge,
        layer: k,
        bottom: surf[k] as Vec3[],
        top: surf[k + 1] as Vec3[],
      }).flatMap((s) => cutRoofByBoxes(boxes, s, face)),
    );
  });
}

/** Plochy roviny `plane` v odsazeních `ds` (kolmo k referenční rovině) – podbití v přesahu (roof-overhang/). */
export function roofPlaneSurfaces(model: Model, roof: Roof, geo: RoofGeometry, plane: number, ds: number[]) {
  const D = roofLayerOffsets(roofLayers(model, roof));
  const pl = new Planes(geo, roof.eaveCut, D.at(-1) ?? 0, joinFace(model, roof), null);
  const p = geo.planes.find((q) => q.edge === plane);
  return p ? ds.map((d) => pl.surface(p, d)) : [];
}

/**
 * Tělesa vrstev bez otvorů ve střeše (vikýř, komín – holes.ts): 3D, řez a IFC; `under` false = bez obložení pod boční
 * zdí vikýře (pohled zvenku ho nevidí).
 */
export function roofSolidsCut(
  model: Model,
  roof: Roof,
  geo: RoofGeometry = roofGeometry(model, roof),
  trim = true,
  under = true,
): RoofSolid[] {
  const holes = roofHoles(model, roof.id);
  const solids = roofSolids(model, roof, geo);
  // Obložení jde i pod boční zdí vikýře (cheek-strips.ts).
  const lining = under && holes.length ? liningHoles(model, roof.id) : { count: 0, holes };
  const opened = solids.flatMap((s) => cutRoofSolids([s], s.layer < lining.count ? lining.holes : holes));
  const vertical = landOnMain(model, roof, opened);
  // Vikýř v otvoru hlavní střechy pokračuje celou skladbou až k hraně otvoru (join-hole.ts).
  const filled = [...vertical, ...fillMainHole(model, roof, (o) => roofSolids(model, roof, geo, o))];
  const cut = cutAtMainJoints(model, roof, cutRoofWindows(model, roof.id, filled));
  // Vikýř na hřeben: protější rovina v pásu vikýře až po pokos se střechou vikýře (po otvorech – otvor
  // vikýře končí v hřebeni a pokos za hřeben přesahuje).
  const ridged = cutAtRidgeJoins(model, roof, cut, (o) => roofSolids(model, roof, geo, o));
  // Přesah jen z části skladby (roof-overhang/): vrstvy „končí u stěny“ se oříznou v líci zdi; bez ořezu
  // (trim false) = obálka střechy pro zakrývání v pohledu (přesah uzavírá podbití a čelo).
  const joined = cutAtJoins(model, roof, ridged);
  // Přesah nízko nad nižší rovinou domu s odskokem se ořízne o její krytinu (overlap-cut.ts).
  return cutOverlaps(geo, solids, trim ? trimOverhang(model, roof, geo, joined) : joined);
}

/**
 * Trojúhelníky povrchu tělesa (normály ven): spodek, vršek a boky. Svislá čela (profil po hraně střechy,
 * roof-edge/) nesou vlastní trojúhelníky `caps`, jinak se rozloží v půdorysu.
 */
export function solidTriangles(
  s: Pick<RoofSolid, 'bottom' | 'top'> & { readonly caps?: readonly [number, number, number][] },
): [Vec3, Vec3, Vec3][] {
  const tris = s.caps ?? triangulate(s.top);
  const out: [Vec3, Vec3, Vec3][] = [];
  for (const [a, b, c] of tris) {
    out.push([s.top[a], s.top[b], s.top[c]] as [Vec3, Vec3, Vec3]);
    out.push([s.bottom[a], s.bottom[c], s.bottom[b]] as [Vec3, Vec3, Vec3]);
  }
  const n = s.bottom.length;
  for (let m = 0; m < n; m++) {
    const [b0, b1] = [s.bottom[m], s.bottom[(m + 1) % n]] as [Vec3, Vec3];
    const [t0, t1] = [s.top[m], s.top[(m + 1) % n]] as [Vec3, Vec3];
    out.push([b0, b1, t1], [b0, t1, t0]);
  }
  return out;
}
