// Díly sprchy v jazyku šablon (docs/navrh-zarizovaci-predmety.md kap. 4, etapa Z2): nástěnná a podomítková baterie a
// hlavice na rameni. Míry obvyklé: rozteč 150, hlavice ø 250, výtok 180. Baterie jde na zadní stěnu (osa po x) i na
// boční stěnu vlevo (osa po y), proto se body píší jako „po stěně“ a „od stěny“.
import type { Formula, PartDef } from '../../item-template/custom-types.ts';
import type { ItemShape, SymbolLineRole } from '../types.ts';
import { circle, shapeAt, turned } from './sanitary-parts.ts';
import { seg } from './spec.ts';

/** Stěna, na které baterie je: zadní, nebo boční vlevo (zrcadlený kus ji má vpravo). */
export type TapWall = 'back' | 'side';

/** Vyložení hlavice od stěny, její průměr a vyložení výtoku (mm). */
export const [HEAD_OUT, HEAD_D, SPOUT] = [330, 250, 180];
/** Jak vysoko nad spodkem hlavice sahá rameno (mm). */
export const HEAD_TOP = 75;
/** Osa tělesa nástěnné baterie od stěny, jeho délka a průměr trubek (mm). */
const [BODY, BODY_W, PIPE] = [40, 180, 22];

/** Bod „po stěně, od stěny“ v osách předmětu. */
const at = (w: TapWall, along: Formula, out: Formula) =>
  w === 'back' ? { x: along, y: out } : { x: out, y: along };

interface Rod {
  readonly id: string;
  readonly name: string;
  readonly dir: 'out' | 'along';
  readonly along: Formula;
  readonly out: number;
  readonly z: Formula;
  readonly d: number;
  readonly len: Formula;
}

/** Vodorovný válec kolmo ke stěně, nebo podél ní; `along`, `out`, `z` = začátek jeho osy. */
function rod(w: TapWall, p: Rod): PartDef {
  const r = p.d / 2;
  const out = p.dir === 'out';
  const corner = out ? at(w, `${p.along} - ${r}`, p.out) : at(w, p.along, p.out - r);
  const [across, forward] = out ? [p.d, p.len] : [p.len, p.d];
  return {
    ...{ id: p.id, name: p.name, role: 'metal' },
    shape: { kind: 'cylinder', axis: (w === 'back') === out ? 'y' : 'x', sides: 24 },
    ...{ ...corner, z: `${p.z} - ${r}`, dz: p.d },
    ...(w === 'back' ? { dx: across, dy: forward } : { dx: forward, dy: across }),
  };
}

const HEAD_PROFILE = {
  points: [
    [0, 0],
    [HEAD_D / 2 - 2, 0],
    [HEAD_D / 2, 2],
    [HEAD_D / 2, 8],
    [HEAD_D / 2 - 6, 10],
    [30, 14],
    [14, 26],
    [0, 26],
  ],
} as const;

/** Místo baterie po stěně, výška její osy a spodku hlavice; `id` = předpona dílů. */
export interface TapSpot {
  readonly id: string;
  readonly along: Formula;
  readonly z: Formula;
  readonly headZ: Formula;
}

/** Hlavice na rameni ze stěny (`from` 0), nebo z tyče baterie. */
function head(w: TapWall, { id, along, headZ }: TapSpot, from: number): PartDef[] {
  const end = at(w, 0, HEAD_OUT - from);
  const z = `${headZ} + ${HEAD_TOP - PIPE / 2}`;
  return [
    turned(`${id}hlavice`, 'Hlavová sprcha', { ...at(w, along, HEAD_OUT), z: headZ }, HEAD_PROFILE, 'z', 40),
    {
      ...{ id: `${id}rameno`, name: 'Rameno hlavice', role: 'metal' },
      shape: {
        ...{ kind: 'tube', d: PIPE, bend: 30, segments: 20 },
        path: [
          { x: 0, y: 0, z: 0 },
          { ...end, z: 0 },
          { ...end, z: -44 },
        ],
      },
      ...{ ...at(w, along, from), z },
    },
  ];
}

/** Tyč od nástěnné baterie k rameni hlavice. */
const riser = (w: TapWall, { id, along, z, headZ }: TapSpot): PartDef => ({
  ...{ id: `${id}tyc`, name: 'Tyč sprchy', role: 'metal', shape: { kind: 'cylinder', axis: 'z', sides: 20 } },
  ...at(w, `${along} - ${PIPE / 2}`, BODY - PIPE / 2),
  ...{ z, dx: PIPE, dy: PIPE, dz: `${headZ} + ${HEAD_TOP} - (${z})` },
});

/** Výtok ze stěny pro vanu a umyvadlo; `down` = o kolik je níž než osa baterie. */
const spout = (w: TapWall, { id, along, z }: TapSpot, from: number, down = 0): PartDef => ({
  ...{ id: `${id}vytok`, name: 'Výtok', role: 'metal' },
  shape: {
    ...{ kind: 'tube', d: 24, bend: 18, segments: 20 },
    path: [
      { x: 0, y: 0, z: 0 },
      { ...at(w, 0, SPOUT - 12 - from), z: 0 },
      { ...at(w, 0, SPOUT - 12 - from), z: -28 },
    ],
  },
  ...{ ...at(w, along, from), z: `${z} - ${down}` },
});

/** Ruční sprcha: vedle osy baterie, výška držáku nad osou a délka sluchátka (mm; maketa pohled na sprchu). */
const HAND = { side: 85, out: 62, rise: 490, len: 160, below: 210 } as const;
/** Kam nad osu baterie ruční sprcha sahá (mm). */
export const HAND_TOP = HAND.rise + HAND.len;

/**
 * Ruční sprcha v držáku vpravo od baterie (při pohledu na stěnu) s hadicí k jejímu tělesu. `on` = podmínka, `withHead` =
 * nad ní je hlavice, pod kterou se musí vejít.
 */
export function handShower(w: TapWall, { id, along, z, headZ }: TapSpot, on: Formula, withHead: Formula) {
  // Na boční stěně vlevo je vpravo směrem k rohu.
  const right = w === 'back' ? 1 : -1;
  const x = `${along} + ${right * HAND.side}`;
  const rise = `if(${withHead}, min(${HAND.rise}, ${headZ} - (${z}) - ${HAND.below}), ${HAND.rise})`;
  const low = 24;
  const hose = [
    [HAND.side, HAND.out, 1],
    [HAND.side + 18, HAND.out + 14, 0.68],
    [HAND.side - 4, HAND.out + 14, 0.34],
    [HAND.side / 2, HAND.out, 0.14],
    [20, BODY, 0],
  ] as const;
  const from = hose[0];
  const parts: PartDef[] = [
    {
      ...{ id: `${id}rucni`, name: 'Ruční sprcha', role: 'metal' },
      shape: {
        ...{ kind: 'loft', axis: 'z', segments: 32, rimFillet: 6, baseFillet: 3 },
        sections: [
          { at: 0, contour: { roundRect: [24, 24, 11] } },
          { at: HAND.len * 0.5, contour: { roundRect: [28, 26, 12] } },
          { at: HAND.len, contour: { roundRect: [50, 34, 14] } },
        ],
      },
      ...{ ...at(w, x, HAND.out), z: `${z} + ${rise}` },
    },
    rod(w, {
      ...{ id: `${id}drzak`, name: 'Držák sprchy', dir: 'out', along: x, out: 0 },
      ...{ z: `${z} + ${rise} + 40`, d: 20, len: HAND.out },
    }),
    {
      ...{ id: `${id}hadice`, name: 'Hadice sprchy', role: 'metal' },
      shape: {
        ...{ kind: 'tube', d: 12, bend: 40, segments: 12 },
        path: hose.map(([a, o, f]) => ({
          ...at(w, right * (a - from[0]), o - from[1]),
          z: `(${rise} - ${low}) * ${f - 1}`,
        })),
      },
      ...{ ...at(w, x, HAND.out), z: `${z} + ${rise} + 2` },
    },
  ];
  return when(on, parts);
}

const when = (cond: Formula, parts: readonly PartDef[]): PartDef[] =>
  parts.map((p) => ({ ...p, when: cond }));

/** Nástěnná baterie: těleso na dvou růžicích, pak tyč s hlavicí, nebo výtok. Podmínky jsou vzorce. */
export function wallMixer(w: TapWall, spot: TapSpot, on: Formula, withHead: Formula): PartDef[] {
  const { id, along, z } = spot;
  const rose = (k: number) =>
    rod(w, {
      ...{ id: `${id}ruzice${k < 0 ? 1 : 2}`, name: 'Růžice', dir: 'out' },
      ...{ along: `${along} + ${k * 60}`, out: 0, z, d: 56, len: 14 },
    });
  const body = rod(w, {
    ...{ id: `${id}teleso`, name: 'Baterie', dir: 'along' },
    ...{ along: `${along} - ${BODY_W / 2}`, out: BODY, z, d: 46, len: BODY_W },
  });
  return [
    ...when(on, [rose(-1), rose(1), body]),
    ...when(`(${on}) and (${withHead})`, [riser(w, spot), ...head(w, spot, BODY)]),
    ...when(`(${on}) and not (${withHead})`, [spout(w, spot, BODY)]),
  ];
}

/** Podomítková baterie: krycí deska s pákou, hlavice nebo výtok jdou ze stěny. */
export function concealedMixer(spot: TapSpot, withHead: Formula): PartDef[] {
  const { id, along, z } = spot;
  const plate: PartDef = {
    ...{ id: `${id}deska`, name: 'Krycí deska', role: 'metal' },
    shape: {
      ...{ kind: 'loft', axis: 'y', segments: 32, rimFillet: 3 },
      sections: [0, 10].map((q) => ({ at: q, contour: { roundRect: [160, 160, 14] } })),
    },
    ...{ x: along, y: 0, z },
  };
  const knob = rod('back', { id: `${id}paka`, name: 'Páka', dir: 'out', along, out: 10, z, d: 46, len: 42 });
  return [
    plate,
    knob,
    ...when(withHead, head('back', spot, 0)),
    ...when(`not (${withHead})`, [spout('back', spot, 0, 105)]),
  ];
}

/** Značka baterie v půdorysu podle makety: těleso, výtok nebo rameno a čárkovaně hlavice nad hlavou. */
export function tapPlan(w: TapWall, along: number, withHead: boolean): ItemShape['plan'] {
  const point = (a: number, o: number) => at(w, a, o) as { x: number; y: number };
  const line = (a0: number, o0: number, a1: number, o1: number) => {
    const [p, q] = [point(a0, o0), point(a1, o1)];
    return seg(p.x, p.y, q.x, q.y);
  };
  const size = w === 'back' ? [BODY_W, 60, 25] : [60, BODY_W, 25];
  const body = shapeAt('roundRect', size, point(along, 30).x, point(along, 30).y, 'outline');
  const ring = (a: number, o: number, r: number, role?: SymbolLineRole) =>
    circle(point(a, o).x, point(a, o).y, r, role);
  const out = line(along, 60, along, withHead ? HEAD_OUT - HEAD_D / 2 : SPOUT);
  const over = withHead ? [ring(along, HEAD_OUT, HEAD_D / 2, 'hidden')] : [];
  return {
    coarse: body,
    medium: [...body, out, ...over],
    fine: [...body, out, ring(along - 60, 30, 18), ring(along + 60, 30, 18), ...over],
  };
}
