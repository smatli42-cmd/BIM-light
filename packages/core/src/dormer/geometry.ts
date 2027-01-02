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
import { dormerSpec, type DormerSpec } from './dormer-type.ts';
import { builtDepth, dormerDepths, maxDormerWidth } from './side-room.ts';
import { DORMER_LIMITS, type Dormer } from './types.ts';

export interface DormerGeometry {
  readonly edge: EdgeLine;
  readonly plane: RoofPlane;
  readonly elevation: number;
  /** Vnější líce bočnic podél okapu. */
  readonly s0: number;
  readonly s1: number;
  /** Vnější líc čela od ref. čáry okapu; tloušťka čela a bočnic. */
  readonly vf: number;
  readonly tw: number;
  readonly tc: number;
  /** Skladby dílů z typu vikýře. */
  readonly spec: DormerSpec;
  /** Horní líc hlavní střechy na vnějším líci čela (absolutně) a ref. čára vikýře. */
  readonly zf: number;
  readonly refZ: number;
  /** Spodní líc hlavní střechy a střechy vikýře u ref. čáry okapu (v = 0, absolutně); dál stoupá se sklonem. */
  readonly mainUnder: number;
  readonly dormerUnder: number;
  readonly vCheek: number;
  readonly vHole: number;
  readonly vBack: number;
  /** Svislá hrana otvoru ve zlomu (konec otvoru v hlavní střeše, join.ts). */
  readonly vJoin: number;
  /** Hřeben hlavní střechy nad okapem (v). */
  readonly vRidge: number;
  /**
   * Vikýř na hřeben bez posunu: protější rovina za hřebenem (střecha vikýře se s ní spojí jako hřeben, otvor
   * sahá k hřebeni); null = zlom v ploše hlavní střechy.
   */
  readonly back: number | null;
  /** Skutečný sklon střechy vikýře (°; na hřeben spočítaný). */
  readonly slope: number;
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
function verticalOffsets(
  model: Model,
  typeId: string,
  cos: number,
): { bottom: number; top: number; coreTop: number } {
  const layers = roofLayers(model, { typeId } as Roof);
  const d = roofLayerOffsets(layers);
  const last = layers.map((l) => l.function).lastIndexOf('core');
  const coreTop = last < 0 ? (d.at(-1) ?? 0) : (d[last + 1] ?? 0);
  return { bottom: (d[0] ?? 0) / cos, top: (d.at(-1) ?? 0) / cos, coreTop: coreTop / cos };
}

/** Kde se potkají dvě přímky z = a + k·v (průsečnice rovin). */
const meet = (a1: number, k1: number, a2: number, k2: number) => (a2 - a1) / (k1 - k2);

interface Levels {
  readonly ref0: number;
  readonly tanMain: number;
  readonly elevation: number;
  readonly roofTypeId: string;
  readonly main: { readonly bottom: number; readonly top: number; readonly coreTop: number };
}

/** Spodek čela (absolutně): u fasády nad podlažím, jinak horní líc hlavní střechy na vnějším líci čela. */
const frontZ = (st: Dormer['settings'], k: Levels) =>
  st.front === 'facade' ? k.elevation + st.frontBase : k.ref0 + k.tanMain * st.eaveDistance + k.main.top;

/**
 * tg sklonu střechy vikýře: zadaný, nebo (na hřeben) takový, aby horní líc vzadu ležel na hřebeni hlavní
 * střechy sníženém o `ridgeDrop` – svislá tloušťka skladby závisí na sklonu, proto pár kroků iterace.
 */
function dormerTan(model: Model, st: Dormer['settings'], k: Levels, vRidge: number): number {
  if (st.roofTo !== 'ridge') return Math.tan(rad(st.slope));
  const refZ = frontZ(st, k) + st.frontHeight;
  const ridgeTop = k.ref0 + k.tanMain * vRidge + k.main.top - st.ridgeDrop;
  const run = Math.max(1, vRidge - st.eaveDistance);
  let t = 0;
  for (let i = 0; i < 8; i++) {
    const own = verticalOffsets(model, k.roofTypeId, 1 / Math.sqrt(1 + t * t));
    t = (ridgeTop - refZ - own.top) / run;
  }
  return t;
}

/** Výšky a průsečnice v souřadnici v (od ref. čáry okapu). */
function levels(model: Model, st: Dormer['settings'], k: Levels, tanDormer: number) {
  const own = verticalOffsets(model, k.roofTypeId, 1 / Math.sqrt(1 + tanDormer * tanDormer));
  const zf = frontZ(st, k);
  const refZ = zf + st.frontHeight;
  const a = refZ - tanDormer * st.eaveDistance;
  const top = k.ref0 + k.main.top;
  const vCheek = meet(a + own.bottom, tanDormer, top, k.tanMain);
  const vHole = meet(a + own.top, tanDormer, top, k.tanMain);
  const vBack = Math.max(vHole, meet(a + own.bottom, tanDormer, k.ref0 + k.main.bottom, k.tanMain));
  // Svislá hrana otvoru: spodní líc nosné vrstvy vikýře (ref. čára) na horním líci nosné vrstvy hlavní střechy.
  const vJoin = meet(a, tanDormer, k.ref0 + k.main.coreTop, k.tanMain);
  const under = { mainUnder: k.ref0 + k.main.bottom, dormerUnder: a + own.bottom };
  return { zf, refZ, vCheek, vHole, vBack, vJoin, ...under };
}

/** Bod půdorysu ze souřadnic (s podél okapu, v od ref. čáry okapu do střechy). */
const pointAt =
  (edge: EdgeLine) =>
  (s: number, v: number): Vec2 => ({
    x: edge.d.x * s + edge.n.x * (edge.c + v),
    y: edge.d.y * s + edge.n.y * (edge.c + v),
  });

/** Hřeben (nejvzdálenější bod roviny od okapu) v souřadnici v. */
const ridgeOf = (edge: EdgeLine, plane: RoofPlane) =>
  Math.max(...plane.polygon.map((q) => edge.n.x * q.x + edge.n.y * q.y - edge.c));

/** Protější rovina za hřebenem v půli šířky vikýře (vikýř na hřeben bez posunu), jinak null. */
function backPlane(model: Model, roof: Roof, d: Dormer, q: Vec2): number | null {
  if (d.settings.roofTo !== 'ridge' || d.settings.ridgeDrop > 1) return null;
  const g = roofGeometry(model, roof);
  return g.planes.find((p) => p.edge !== d.edge && insidePoly(q, p.polygon))?.edge ?? null;
}

/** Sklon střechy vikýře mimo meze (strmější než hlavní střecha, na hřeben skoro vodorovná). */
function slopeProblem(st: Dormer['settings'], tanDormer: number, tanMain: number): string | null {
  const ridge = st.roofTo === 'ridge';
  if (tanDormer >= tanMain - 0.02)
    return ridge
      ? 'Střecha vikýře na hřeben by byla strmější než hlavní střecha – zvětši výšku čela nebo odstup od okapu'
      : 'Sklon vikýře musí být menší než sklon hlavní střechy';
  if (ridge && tanDormer < Math.tan(rad(DORMER_LIMITS.slope[0])))
    return 'Střecha vikýře na hřeben by byla skoro vodorovná – sniž výšku čela nebo ji dej pod hřeben';
  return null;
}

/** Kontrola polohy: vikýř musí ležet v rovině střechy a pod hřebenem; text chyby, nebo null. */
function placeProblem(
  g: Omit<DormerGeometry, 'at' | 'slope' | 'spec' | 'back'> & { at: DormerGeometry['at'] },
) {
  const [v0, vIn] = dormerDepths(g);
  const corners = [g.at(g.s0, v0), g.at(g.s1, v0), g.at(g.s1, vIn), g.at(g.s0, vIn)];
  const deep = g.vHole > g.vRidge + 1;
  if (!deep && corners.every((q) => insidePoly(q, g.plane.polygon))) return null;
  const max = deep ? null : maxDormerWidth(g);
  if (max === null || max >= g.s1 - g.s0)
    return 'Vikýř nevychází do roviny střechy (zmenši šířku, výšku čela nebo odstup od okapu)';
  return (
    'Vikýř nevychází do roviny střechy – přešel by přes nároží nebo okraj. Na tomto místě a při této ' +
    `výšce čela může být široký nejvýš ${max} mm`
  );
}

/** Geometrie vikýře, nebo text chyby (rovina neexistuje, vikýř nevychází do roviny, strmý sklon). */
export function dormerGeometry(model: Model, roof: Roof, d: Dormer): DormerGeometry | string {
  const g = unplacedGeometry(model, roof, d);
  if (typeof g === 'string') return g;
  const problem = placeProblem(g);
  if (!problem) return g;
  // Ručně upravená střecha smí končit dřív, než vychází: pak rozhoduje, kam díly doopravdy sahají.
  const vHole = builtDepth(model, d, g);
  return vHole === null ? problem : (placeProblem({ ...g, vHole }) ?? { ...g, vHole });
}

/** Totéž bez kontroly, že se vikýř do roviny střechy vejde (proč nejde složit zpět, compare.ts). */
export function unplacedGeometry(model: Model, roof: Roof, d: Dormer): DormerGeometry | string {
  const g = roofGeometry(model, roof);
  const edge = g.edges[d.edge];
  const plane = g.planes.find((p) => p.edge === d.edge);
  if (!edge || !plane || edge.gable) return 'Hrana střechy pod vikýřem není okap (rovina chybí)';
  const st = d.settings;
  const tanMain = edge.tan;
  const spec = dormerSpec(model, d, roof);
  const ref0 = g.refZ + edge.lift;
  const main = verticalOffsets(model, roof.typeId, 1 / Math.sqrt(1 + tanMain * tanMain));
  const elevation = model.storeys[roof.storeyId]?.elevation ?? 0;
  const k: Levels = { ref0, tanMain, elevation, roofTypeId: spec.roofTypeId, main };
  const vRidge = ridgeOf(edge, plane);
  const tanDormer = dormerTan(model, st, k, vRidge);
  const bad = slopeProblem(st, tanDormer, tanMain);
  if (bad) return bad;
  const facade = st.front === 'facade';
  const lv = levels(model, st, k, tanDormer);
  const { refZ, vCheek } = lv;
  const vf = st.eaveDistance;
  const tw = wallTypeThickness(model, spec.frontWallTypeId);
  const tc = wallTypeThickness(model, spec.cheekWallTypeId);
  const s0 = edge.d.x * edge.a.x + edge.d.y * edge.a.y + d.along - st.width / 2;
  const s1 = s0 + st.width;
  if (vCheek < vf + tw + 100) return 'Vikýř je příliš nízký – střecha vikýře dosedne hned za čelem';
  if (facade && refZ < ref0 + tanMain * vf + main.top + 100)
    return 'Čelo v líci fasády je nižší než hlavní střecha – zvětši výšku čela';
  // Čelo v líci fasády: otvor přeruší i okap (od přesahu před čelem), bočnice sahají na spodní líc střechy.
  const vOpen = facade ? Math.min(vf, 0) - edge.overhang - 100 : vf + tw;
  const baseOffset = facade ? main.bottom - main.top : 0;
  const sizes = { s0, s1, vf, tw, tc, ...lv, vOpen, vRidge, baseOffset };
  const geo = { edge, plane, elevation, facade, tanMain, tanDormer, at: pointAt(edge), ...sizes };
  const back = backPlane(model, roof, d, geo.at((s0 + s1) / 2, vRidge + 50));
  return { ...geo, back, spec, slope: (Math.atan(tanDormer) * 180) / Math.PI };
}
