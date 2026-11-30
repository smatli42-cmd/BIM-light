// Geometrie pultového vikýře (prvky stavby 15) v souřadnicích hrany okapu hlavní střechy: s = podél okapu,
// v = vodorovně od referenční čáry okapu směrem do střechy. Hlavní střecha i střecha vikýře jsou roviny
// stoupající s v, takže všechny průsečnice jsou vodorovné přímky rovnoběžné s okapem:
// - čelo: vnější líc ve v_f (odstup od okapu), spodek na horním líci hlavní střechy (z_f),
// - referenční čára vikýře (spodní líc krokví) na vnějším líci čela ve výšce z_f + výška čela,
// - bočnice končí, kde spodní líc vikýře dosedne na horní líc hlavní střechy (v_cheek),
// - otvor v hlavní střeše končí, kde se potkají horní líce obou střech (v_hole – úžlabí, oplechování),
// - střecha vikýře končí svisle, kde se potkají spodní líce (v_back), schovaná ve skladbě hlavní střechy.
import type { Vec2 } from '../geometry/index.ts';
import type { Model } from '../model/types.ts';
import type { EdgeLine } from '../roof/edge-lines.ts';
import { roofGeometry, type RoofPlane } from '../roof/planes.ts';
import { roofLayerOffsets, roofLayers } from '../roof/queries.ts';
import type { Roof } from '../roof/types.ts';
import { insidePoly } from '../roof-frame/spec.ts';
import type { Dormer } from './types.ts';

export interface DormerGeometry {
  readonly edge: EdgeLine;
  readonly plane: RoofPlane;
  readonly elevation: number;
  /** Vnější líce bočnic podél okapu. */
  readonly s0: number;
  readonly s1: number;
  /** Vnější líc čela od ref. čáry okapu; tloušťka stěn. */
  readonly vf: number;
  readonly tw: number;
  /** Horní líc hlavní střechy na vnějším líci čela (absolutně) a ref. čára vikýře. */
  readonly zf: number;
  readonly refZ: number;
  readonly vCheek: number;
  readonly vHole: number;
  readonly vBack: number;
  /** Začátek otvoru v hlavní střeše (u fasády před okapem) a odsazení spodku bočnic od horního líce. */
  readonly vOpen: number;
  readonly baseOffset: number;
  readonly facade: boolean;
  /** tg sklonu hlavní střechy a vikýře. */
  readonly tanMain: number;
  readonly tanDormer: number;
  /** Bod půdorysu ze souřadnic (s, v). */
  readonly at: (s: number, v: number) => Vec2;
}

/** Tloušťka typu stěny (nejširší výškový pás, mm). */
export function wallTypeThickness(model: Model, typeId: string): number {
  const bands = model.wallTypes[typeId]?.bands ?? [];
  return Math.max(0, ...bands.map((b) => b.layers.reduce((s, l) => s + l.thickness, 0)));
}

const rad = (deg: number) => (deg * Math.PI) / 180;

/** Svislá vzdálenost spodního a horního líce skladby od referenční roviny (mm). */
function verticalOffsets(model: Model, typeId: string, cos: number): { bottom: number; top: number } {
  const roof = { typeId } as Roof;
  const d = roofLayerOffsets(roofLayers(model, roof));
  return { bottom: (d[0] ?? 0) / cos, top: (d.at(-1) ?? 0) / cos };
}

/** Kde se potkají dvě přímky z = a + k·v (průsečnice rovin). */
const meet = (a1: number, k1: number, a2: number, k2: number) => (a2 - a1) / (k1 - k2);

/** Výšky a průsečnice v souřadnici v (od ref. čáry okapu). */
function levels(
  model: Model,
  roof: Roof,
  d: Dormer,
  k: { ref0: number; tanMain: number; tanDormer: number; elevation: number },
) {
  const st = d.settings;
  const main = verticalOffsets(model, roof.typeId, 1 / Math.sqrt(1 + k.tanMain * k.tanMain));
  const own = verticalOffsets(model, st.roofTypeId, Math.cos(rad(st.slope)));
  const vf = st.eaveDistance;
  const zf = st.front === 'facade' ? k.elevation + st.frontBase : k.ref0 + k.tanMain * vf + main.top;
  const refZ = zf + st.frontHeight;
  const a = refZ - k.tanDormer * vf;
  const top = k.ref0 + main.top;
  const vCheek = meet(a + own.bottom, k.tanDormer, top, k.tanMain);
  const vHole = meet(a + own.top, k.tanDormer, top, k.tanMain);
  const vBack = Math.max(vHole, meet(a + own.bottom, k.tanDormer, k.ref0 + main.bottom, k.tanMain));
  return { main, ref0: k.ref0, zf, refZ, vCheek, vHole, vBack };
}

/** Geometrie vikýře, nebo text chyby (rovina neexistuje, vikýř nevychází do roviny, strmý sklon). */
export function dormerGeometry(model: Model, roof: Roof, d: Dormer): DormerGeometry | string {
  const g = roofGeometry(model, roof);
  const edge = g.edges[d.edge];
  const plane = g.planes.find((p) => p.edge === d.edge);
  if (!edge || !plane || edge.gable) return 'Hrana střechy pod vikýřem není okap (rovina chybí)';
  const st = d.settings;
  const tanMain = edge.tan;
  const tanDormer = Math.tan(rad(st.slope));
  if (tanDormer >= tanMain - 0.02) return 'Sklon vikýře musí být menší než sklon hlavní střechy';
  const elevation = model.storeys[roof.storeyId]?.elevation ?? 0;
  const facade = st.front === 'facade';
  const lv = levels(model, roof, d, { ref0: g.refZ + edge.lift, tanMain, tanDormer, elevation });
  const { main, ref0, zf, refZ, vCheek, vHole, vBack } = lv;
  const vf = st.eaveDistance;
  const tw = wallTypeThickness(model, st.wallTypeId);
  const s0 = edge.d.x * edge.a.x + edge.d.y * edge.a.y + d.along - st.width / 2;
  const s1 = s0 + st.width;
  const at = (s: number, v: number): Vec2 => ({
    x: edge.d.x * s + edge.n.x * (edge.c + v),
    y: edge.d.y * s + edge.n.y * (edge.c + v),
  });
  if (vCheek < vf + tw + 100) return 'Vikýř je příliš nízký – střecha vikýře dosedne hned za čelem';
  const corners = [at(s0, Math.max(vf, 0)), at(s1, Math.max(vf, 0)), at(s1, vHole), at(s0, vHole)];
  if (!corners.every((q) => insidePoly(q, plane.polygon)))
    return 'Vikýř nevychází do roviny střechy (zmenši šířku, výšku čela nebo odstup od okapu)';
  if (facade && refZ < ref0 + tanMain * vf + main.top + 100)
    return 'Čelo v líci fasády je nižší než hlavní střecha – zvětši výšku čela';
  // Čelo v líci fasády: otvor přeruší i okap (od přesahu před čelem), bočnice sahají na spodní líc střechy.
  const vOpen = facade ? Math.min(vf, 0) - edge.overhang - 100 : vf + tw;
  const baseOffset = facade ? main.bottom - main.top : 0;
  return {
    edge,
    plane,
    elevation,
    s0,
    s1,
    vf,
    tw,
    zf,
    refZ,
    vCheek,
    vHole,
    vBack,
    vOpen,
    baseOffset,
    facade,
    tanMain,
    tanDormer,
    at,
  };
}
