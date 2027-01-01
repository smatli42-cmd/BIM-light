// Díly pultového vikýře z geometrie (geometry.ts): čelní stěna po vnějším líci čela, bočnice od čela
// dozadu (tloušťka dovnitř vikýře), střecha vikýře (okap nad čelem se sklonem, boky a záda štít) a otvor
// v hlavní střeše mezi vnitřními líci stěn až k úžlabí. Stěny mají spodek na horním líci hlavní střechy
// (`roofBase`) a vršek pod střechou vikýře (`roofAttach`) – tvar bočnic (trojúhelník) se vždy počítá.
// Referenční čáry čela a bočnic se potkají ve vnějších rozích; roh je uložené napojení (generate.ts),
// vrstvy v rohu řeší společné napojení stěn podle priorit. Typy stěn a střechy jsou z typu vikýře.
import type { Id } from '../ids/index.ts';
import { IFC_CLASS } from '../model/categories.ts';
import type { Roof } from '../roof/types.ts';
import type { SlabOpening } from '../slab-opening/types.ts';
import type { Wall } from '../wall/types.ts';
import { FLAT_TOP } from '../wall-height/top-profile.ts';
import type { DormerGeometry } from './geometry.ts';
import type { Dormer, DormerPart } from './types.ts';

export interface DormerParts {
  readonly walls: readonly Wall[];
  readonly roof: Roof;
  readonly hole: SlabOpening;
}

const r1 = (v: number) => Math.round(v * 10) / 10;
const pt = (p: { x: number; y: number }) => ({ x: r1(p.x), y: r1(p.y) });

interface Ctx {
  readonly main: Roof;
  readonly d: Dormer;
  readonly g: DormerGeometry;
  readonly ids: Readonly<Record<DormerPart, Id>>;
}

/** Společné vlastnosti dílů a vazba na generátor. */
const base = ({ main, d, ids }: Ctx, key: DormerPart) => ({
  id: ids[key],
  discipline: 'architecture',
  status: d.status,
  variant: d.variant,
  storeyId: main.storeyId,
  generator: { generatorId: d.id, locked: false, key },
});

/** Stěna vikýře po referenční čáře a → b (s, v), vršek pod střechou vikýře, spodek na hlavní střeše. */
function wall(c: Ctx, key: DormerPart, a: [number, number], b: [number, number], rise: number): Wall {
  const { main, d, g, ids } = c;
  return {
    ...base(c, key),
    ifcClass: IFC_CLASS.wall,
    category: 'wall',
    typeId: key === 'front' ? g.spec.frontWallTypeId : g.spec.cheekWallTypeId,
    path: { kind: 'line', start: pt(g.at(...a)), end: pt(g.at(...b)) },
    // Čára je vnější líc, vrstvy jdou jako u každé stěny zevnitř ven (první uvnitř, poslední na čáře).
    referenceLine: 'opp-face',
    side: 'right',
    height: {
      baseStoreyId: main.storeyId,
      baseOffset: r1(g.zf - g.elevation),
      top: { kind: 'height', value: Math.ceil(d.settings.frontHeight + rise * g.tanDormer + 300) },
    },
    topProfile: FLAT_TOP,
    roofAttach: { roofId: ids.roof, offset: 0 },
    // Čelo v líci fasády stojí rovně (podlaha / nadezdívka), ostatní stěny na hlavní střeše.
    ...(!(g.facade && key === 'front') && { roofBase: { roofId: main.id, offset: r1(g.baseOffset) } }),
  };
}

/**
 * Pultová střecha vikýře: okap nad čelem, boky štít; zadní hrana napojená na horní líc hlavní střechy
 * (Join Roof – vrstvy se k němu seříznou, žádný klín ani překryv), končí, kde se potkají horní líce.
 */
function dormerRoof(c: Ctx): Roof {
  const { d, g, main } = c;
  const st = d.settings;
  // Na hřeben bez posunu: zadní hrana v hřebeni, spoj s protější rovinou jako hřeben (roof/join-ridge.ts).
  const vEnd = g.back === null ? g.vHole : g.vRidge;
  const join = g.back === null ? { plane: d.edge } : { plane: g.back, under: d.edge };
  return {
    ...base(c, 'roof'),
    ifcClass: IFC_CLASS.roof,
    category: 'roof',
    typeId: g.spec.roofTypeId,
    outline: [g.at(g.s0, g.vf), g.at(g.s1, g.vf), g.at(g.s1, vEnd), g.at(g.s0, vEnd)].map(pt),
    edges: [
      { kind: 'slope', slope: g.slope, overhang: st.overhangFront },
      { kind: 'gable', slope: g.slope, overhang: st.overhangSide },
      { kind: 'gable', slope: g.slope, overhang: 0 },
      { kind: 'gable', slope: g.slope, overhang: st.overhangSide },
    ],
    refOffset: r1(g.refZ - g.elevation),
    eaveCut: 'vertical',
    joinRoof: { roofId: main.id, edge: 2, ...join },
    ...(st.eave === 'hollow' && {
      hollowEave: { height: st.eaveHeight, thickness: st.eaveBoard, materialId: st.eaveMaterialId },
    }),
  };
}

/**
 * Otvor v hlavní střeše: u fasády přes celou šířku (bočnice na spodním líci), jinak mezi vnitřními líci;
 * na hřeben bez posunu sahá k hřebeni, jinak končí svislou hranou ve zlomu – spodní líc nosné vrstvy vikýře na horním líci nosné vrstvy hlavní střechy.
 */
function dormerHole(c: Ctx): SlabOpening {
  const { g } = c;
  const [h0, h1] = g.facade ? [g.s0, g.s1] : [g.s0 + g.tc, g.s1 - g.tc];
  // Vikýř na hřeben bez posunu: otvor až k hřebeni (u hřebene žádná hrana otvoru, spoj jako hřeben).
  const v1 = g.back === null ? g.vJoin : g.vRidge;
  return {
    ...base(c, 'hole'),
    ifcClass: 'IfcOpeningElement',
    category: 'opening',
    hostIds: [c.main.id],
    outline: [g.at(h0, g.vOpen), g.at(h1, g.vOpen), g.at(h1, v1), g.at(h0, v1)].map(pt),
  };
}

/** Díly vikýře s danými id (klíč dílu → id). */
export function dormerParts(
  main: Roof,
  d: Dormer,
  g: DormerGeometry,
  ids: Readonly<Record<DormerPart, Id>>,
): DormerParts {
  const c: Ctx = { main, d, g, ids };
  const { s0, s1, vf, tw, vCheek } = g;
  const walls = [
    wall(c, 'front', [s0, vf], [s1, vf], tw),
    wall(c, 'cheekA', [s0, vCheek], [s0, vf], vCheek - vf),
    wall(c, 'cheekB', [s1, vf], [s1, vCheek], vCheek - vf),
  ];
  return { walls, roof: dormerRoof(c), hole: dormerHole(c) };
}
