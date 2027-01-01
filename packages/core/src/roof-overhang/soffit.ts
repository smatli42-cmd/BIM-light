// Podbití přesahu střechy (pokyn uživatele 2026-12-01, návrh P2): tělesa pod krokvemi jen v přesahu, okap
// a štít zvlášť podle typu střechy (nebo okapu vikýře, hollow.ts). Rovnoběžně = deska tloušťky t těsně pod referenční rovinou (spodní líc
// krokví) od hranice přesahu k čelu; vodorovně (jen okap) = vodorovná deska od líce zdi k čelu, horní líc
// ve výšce okapu referenční roviny; končí na líci fasády i s izolací (wall-face.ts). Dutý bedněný okap má podhled
// vodorovně ve výšce spodku čela a v boku přesahu štítu zadní prkno u zdi. Roh přesahu patří okapu, štít bere jen pás podél štítu.
import type { Vec3 } from '../covering/frame.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { cutRoofSolids, roofHoles } from '../roof/holes.ts';
import { cutPairs } from '../roof/overlap-cut.ts';
import { overlapPairs } from '../roof/overlap-zones.ts';
import { faceAt, roofJoinPair } from '../roof/join.ts';
import { roofGeometry, type RoofGeometry, type RoofPlane } from '../roof/planes.ts';
import { roofLayerOffsets, roofLayers } from '../roof/queries.ts';
import { roofPlaneSurfaces, type RoofSolid } from '../roof/solids.ts';
import type { Roof, Soffit } from '../roof/types.ts';
import { clipPrismAll } from '../slab-roof/clip.ts';
import type { HalfSpace } from '../slab-roof/joint.ts';
import { insideEdge, outsideEdge, overhangEdges, overhangOffset } from './clips.ts';
import { hollowLevels, roofSoffitSettings, type HollowLevels } from './hollow.ts';
import { overhangStrips } from './strips.ts';
import { soffitEnd, wallFacesAtEaves } from './wall-face.ts';

export interface SoffitSolid extends RoofSolid {
  readonly soffit: 'eave' | 'gable';
  /** Odsazení spodní a horní plochy kolmo k referenční rovině (pás pro šrafu v řezu). */
  readonly offsets: readonly [number, number];
  /** Vodorovná deska dutého okapu (pás šrafy vodorovně). */
  readonly flat?: true;
  /** Zadní prkno dutiny v boku přesahu – do plochy podhledu se nepočítá. */
  readonly back?: true;
}

const at = (pts: readonly Vec3[], z: number): Vec3[] => pts.map((p) => ({ x: p.x, y: p.y, z }));

function solid(
  roof: Roof,
  p: RoofPlane,
  s: Soffit,
  kind: SoffitSolid['soffit'],
  prism: { bottom: readonly Vec3[]; top: readonly Vec3[] },
  keep: HalfSpace[],
  more: Pick<SoffitSolid, 'flat' | 'back'> = {},
): SoffitSolid[] {
  const c = clipPrismAll(prism, keep);
  if (!c) return [];
  return [
    {
      ...c,
      elementId: roof.id,
      materialId: s.materialId as Id,
      core: false,
      plane: p.edge,
      layer: -1,
      soffit: kind,
      offsets: [-s.thickness, 0],
      ...more,
    },
  ];
}

/** Hranol pod krokvemi v rovině (rovnoběžně), nebo vodorovně ve výšce okapu. */
function slabOf(model: Model, roof: Roof, geo: RoofGeometry, p: RoofPlane, s: Soffit, flat: boolean) {
  if (flat) return { bottom: at(p.polygon, p.eaveZ - s.thickness), top: at(p.polygon, p.eaveZ) };
  const [bottom, top] = roofPlaneSurfaces(model, roof, geo, p.edge, [-s.thickness, 0]);
  return bottom && top ? { bottom, top } : null;
}

/**
 * Zadní prkno dutiny v boku přesahu: od spodku podhledu okapu k podhledu štítu (bez něj ke spodku vrstev nad
 * krokvemi); null = podhledy na sebe navazují.
 */
function backBoard(c: {
  model: Model;
  roof: Roof;
  geo: RoofGeometry;
  p: RoofPlane;
  box: HollowLevels;
  s: Soffit;
  under: number | null;
}) {
  const layers = roofLayers(c.model, c.roof);
  const core = layers.map((l) => l.function).lastIndexOf('core');
  const d = c.under === null ? (roofLayerOffsets(layers)[core + 1] ?? 0) : -c.under;
  const [top] = roofPlaneSurfaces(c.model, c.roof, c.geo, c.p.edge, [d]);
  const own = c.geo.edges[c.p.edge];
  if (!top || !own) return null;
  const z = c.geo.refZ + own.lift - (c.box.face + c.s.thickness) * own.tan + d / c.p.normal.z;
  return z < c.box.bottom + 1 ? null : { bottom: at(top, c.box.bottom), top };
}

/** Tělesa podbití střechy (okap a štít); prázdné = typ podbití nemá. U vikýře jen nad krytinou hlavní střechy. */
export function roofSoffits(
  model: Model,
  roof: Roof,
  geo: RoofGeometry = roofGeometry(model, roof),
): SoffitSolid[] {
  const o = roofSoffitSettings(model, roof);
  if (!o.eave && !o.gable) return [];
  const offset = overhangOffset(model, roof);
  const flat = o.eave && o.eave.placement !== 'parallel';
  const faces = flat ? wallFacesAtEaves(model, roof) : new Map<number, number>();
  const j = roofJoinPair(model, roof);
  const above = j ? [faceAt(j.under === null ? j.main : { ...j.main, plane: j.under }, j.main.top)] : [];
  const all = geo.planes.flatMap((p) => {
    const { eave, gable } = overhangEdges(geo, p.edge, roof.joinRoof?.edge);
    const own = geo.edges[p.edge];
    if (!own) return [];
    const out: SoffitSolid[] = [];
    const end = flat ? soffitEnd(faces, p.edge, offset) : offset;
    const box =
      o.eave?.placement === 'hollow' && eave.includes(p.edge)
        ? hollowLevels(model, roof, { height: o.eave.height ?? 0, thickness: o.eave.thickness }, p.edge, geo)
        : null;
    if (o.eave && eave.includes(p.edge)) {
      const t = o.eave.thickness;
      const slab = box
        ? { bottom: at(p.polygon, box.bottom), top: at(p.polygon, box.bottom + t) }
        : slabOf(model, roof, geo, p, o.eave, !!flat);
      const more = box ? { flat: true as const } : {};
      if (slab) out.push(...solid(roof, p, o.eave, 'eave', slab, [outsideEdge(own, end), ...above], more));
    }
    const strips = overhangStrips(geo, p.edge).map((s) => [s.edge, [s.above]] as const);
    if (o.gable)
      for (const [g, part] of [...gable.map((i) => [i, []] as const), ...strips]) {
        const e = geo.edges[g];
        const slab = e ? slabOf(model, roof, geo, p, o.gable, false) : null;
        const keep = e ? [outsideEdge(e, offset), insideEdge(own, end), ...part, ...above] : [];
        if (slab) out.push(...solid(roof, p, o.gable, 'gable', slab, keep));
      }
    if (box && o.eave)
      for (const g of gable) {
        const e = geo.edges[g];
        const back =
          e && backBoard({ model, roof, geo, p, box, s: o.eave, under: o.gable?.thickness ?? null });
        const keep = e
          ? [outsideEdge(e, offset), outsideEdge(own, end), insideEdge(own, end + o.eave.thickness)]
          : [];
        if (back) out.push(...solid(roof, p, o.eave, 'eave', back, [...keep, ...above], { back: true }));
      }
    return out;
  });
  // Nad nižší střechou končí podbití s přesahem (R2812-7). Vikýř v líci fasády přesah přeruší, podbití v něm není.
  const over = cutPairs(geo, overlapPairs(model, roof, geo), all);
  return cutRoofSolids(over, roofHoles(model, roof.id));
}
