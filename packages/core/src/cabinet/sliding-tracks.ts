// Kování posuvných dveří jako tělesa (docs/navrh-posuvne-dvere.md 3): skutečný zjednodušený průřez kolejnic tažený
// po šířce, vozíky a vodítka na koncích křídel, hliníkový rám kolem zrcadla a skla. Klíče `track:top`,
// `track:bottom`, `track:roller:<křídlo>`, `track:frame:<křídlo>`; ve výpisu jsou řádky kování (front-hardware.ts).
import type { LocalBox } from './frame.ts';
import { boardBox } from './frame.ts';
import { roleThickness } from './roles.ts';
import { frameBoxes, rollerBoxes } from './sliding-carriages.ts';
import { railYs, type SlideMeasures } from './sliding-measures.ts';
import { cabinetSlide, isSlideWing, slidingCarrier, wingIndex } from './sliding.ts';
import type { Cabinet, CorpusParams, SlidingDoors } from './types.ts';

export const TRACK_PREFIX = 'track:';
export const isTrackId = (id: string) => id.startsWith(TRACK_PREFIX);
/** Vozíky a vodítka (jen jemná podrobnost). */
export const isRollerId = (id: string) => id.startsWith(`${TRACK_PREFIX}roller:`);

/** Kování, které jede s křídlem. */
export const wingHardware = (b: { readonly gen?: string | undefined }) =>
  ['roller', 'frame'].map((k) => `${TRACK_PREFIX}${k}:${wingIndex(b)}`);

/** Obdélník průřezu: hloubka y a výška z v soustavě skříně. */
export interface SectionRect {
  readonly y0: number;
  readonly y1: number;
  readonly z0: number;
  readonly z1: number;
}

export interface SlidingTrack {
  /** Klíč tělesa: `track:bottom` / `track:top`. */
  readonly id: string;
  readonly where: 'bottom' | 'top';
  /** Nosná kolejnice (nese vozíky); jinak vodicí profil. */
  readonly carrier: boolean;
  /** Obal v lokální soustavě skříně (y od čela skříně). */
  readonly box: LocalBox;
  /** Průřez po profilech (každá samostatná kolej zvlášť). */
  readonly profiles: readonly (readonly SectionRect[])[];
}

/** Tloušťka stěny hliníkového profilu. */
const WALL = 1.5;
const rect = (y0: number, y1: number, z0: number, z1: number): SectionRect => ({ y0, y1, z0, z1 });

/** Profil E / U: pás a stojny dolů (`up` −1) nebo nahoru (+1); `z` = líc desky, na které je. */
function combs([y0, y1]: [number, number], z: number, h: number, n: number, up: 1 | -1): SectionRect[] {
  const band = (a: number, b: number) => (up > 0 ? ([z + a, z + b] as const) : ([z - b, z - a] as const));
  const step = (y1 - y0 - WALL) / n;
  return [
    rect(y0, y1, ...band(0, WALL)),
    ...Array.from({ length: n + 1 }, (_, i) => rect(y0 + i * step, y0 + i * step + WALL, ...band(WALL, h))),
  ];
}

/** Spodní profil šatní skříně: tenký pás a na každé koleji dvojice nízkých stojin, mezi nimi jede kolečko. */
function lowRail([y0, y1]: [number, number], z: number, h: number, pitch: number, n: number): SectionRect[] {
  const edge = Math.max(3, (y1 - y0 - (n - 1) * pitch) / 2);
  const half = Math.min(edge, 5.8);
  const mids = Array.from({ length: n }, (_, i) => y0 + edge + i * pitch);
  return [
    rect(y0, y1, z, z + WALL),
    ...mids.flatMap((y) => [
      rect(y - half, y - half + 2, z + WALL, z + h),
      rect(y + half - 2, y + half, z + WALL, z + h),
    ]),
  ];
}

/** Kolej zapuštěná v drážce: U v desce a okraje na jejím povrchu; `into` = směr do desky. */
function grooveRail([y0, y1]: [number, number], z: number, h: number, into: 1 | -1): SectionRect[] {
  const band = (a: number, b: number) => (into > 0 ? ([z + a, z + b] as const) : ([z - b, z - a] as const));
  return [
    rect(y0, y1, ...band(h - WALL, h)),
    rect(y0, y0 + WALL, ...band(0, h - WALL)),
    rect(y1 - WALL, y1, ...band(0, h - WALL)),
    rect(Math.max(0, y0 - 2), y0 + WALL, ...band(-WALL, 0)),
    rect(y1 - WALL, y1 + 2, ...band(-WALL, 0)),
  ];
}

/** Pojezd na přední hraně stropu (TopLine L): stěna u stropu, háček nahoře a žlab, ve kterém jede kolečko. */
const edgeRunner = ([y0, y1]: [number, number], z: number, h: number): SectionRect[] => [
  rect(y1 - WALL, y1, z - h, z),
  rect(y0 + 3, y1 - WALL, z - h, z - h + WALL),
  rect(y0 + 3, y0 + 3 + WALL, z - h + WALL, z - h + 5),
  rect(y0 + 5, y1 - WALL, z - h / 3, z - h / 3 + WALL),
];

/** Průřez horní a dolní kolejnice; výšky od spodku skříně. */
export function railProfiles(
  p: CorpusParams,
  s: number,
  sl: SlidingDoors,
  m: SlideMeasures,
): Record<'top' | 'bottom', SectionRect[][]> {
  const [under, floor] = [p.plinth, p.plinth + s];
  const [ceiling, lid] = [p.height - s, p.height];
  const top = railYs(sl, m, 'top');
  const bottom = railYs(sl, m, 'bottom');
  const { height: ht } = m.top;
  const { height: hb } = m.bottom;
  const n = sl.tracks;
  if (sl.system === 'front')
    return {
      top: top.map((y) => edgeRunner(y, lid, ht)),
      bottom: bottom.map((y) => combs(y, under, hb, n, -1)),
    };
  if (sl.system === 'smallFront')
    return {
      top: top.map((y) => grooveRail(y, lid, ht, -1)),
      bottom: bottom.map((y) => grooveRail(y, under, hb, 1)),
    };
  if (sl.system === 'small')
    return {
      top: top.map((y) => grooveRail(y, ceiling, ht, 1)),
      bottom: bottom.map((y) => grooveRail(y, floor, hb, -1)),
    };
  return {
    top: top.map((y) => combs(y, ceiling, ht, n, -1)),
    bottom: bottom.map((y) => lowRail(y, floor, hb, m.pitch, n)),
  };
}

function hull(rects: readonly SectionRect[], x: number, dx: number): LocalBox {
  const [y, z] = [Math.min(...rects.map((r) => r.y0)), Math.min(...rects.map((r) => r.z0))];
  const [y1, z1] = [Math.max(...rects.map((r) => r.y1)), Math.max(...rects.map((r) => r.z1))];
  return { x, y, z, dx, dy: y1 - y, dz: z1 - z };
}

type Doors = Pick<Cabinet, 'corpus' | 'roles' | 'sliding' | 'boards'>;

/** Dolní a horní kolejnice posuvných dveří skříně (mezi boky); bez křídel []. */
export function slidingTracks(c: Doors): SlidingTrack[] {
  const { sliding: sl, corpus: p } = c;
  const m = cabinetSlide(c);
  if (!sl || !p || !m || !c.boards.some(isSlideWing)) return [];
  const s = roleThickness(c.roles, 'carcass');
  const r = railProfiles(p, s, sl, m);
  return (['bottom', 'top'] as const).map((where) => ({
    id: `${TRACK_PREFIX}${where}`,
    where,
    carrier: slidingCarrier(sl) === where,
    box: hull(r[where].flat(), s, p.width - 2 * s),
    profiles: r[where],
  }));
}

/** Skupina kvádrů jednoho tělesa kování; `parts` = kusy, které se kreslí každý jedním obrysem. */
export interface SlidingPiece {
  readonly id: string;
  readonly parts: readonly (readonly LocalBox[])[];
  readonly bulk: readonly LocalBox[];
}

/** Všechno kování dveří: kolejnice, vozíky s vodítky a rámy křídel. */
export function slidingPieces(c: Doors): SlidingPiece[] {
  const { sliding: sl, corpus: p } = c;
  const m = cabinetSlide(c);
  const tracks = slidingTracks(c);
  if (!sl || !p || !m || !tracks.length) return [];
  const rails = tracks.map((t) => {
    const { x, dx } = t.box;
    const at = (r: SectionRect) => ({ x, dx, y: r.y0, dy: r.y1 - r.y0, z: r.z0, dz: r.z1 - r.z0 });
    return { id: t.id, parts: t.profiles.map((q) => q.map(at)), bulk: t.profiles.map((q) => hull(q, x, dx)) };
  });
  const wings = c.boards.filter(isSlideWing);
  const own = wings.flatMap((b) => {
    const k = boardBox(b);
    const i = wingIndex(b);
    const rollers = rollerBoxes(sl, m, k, i, tracks);
    const frame = sl.fill === 'board' ? [] : frameBoxes(k, m.leaf);
    return [
      { id: `${TRACK_PREFIX}roller:${i}`, parts: rollers.map((x) => [x]), bulk: rollers },
      ...(frame.length
        ? [
            {
              id: `${TRACK_PREFIX}frame:${i}`,
              parts: frame,
              bulk: [{ ...k, y: k.y + (k.dy - m.leaf) / 2, dy: m.leaf }],
            },
          ]
        : []),
    ];
  });
  return [...rails, ...own];
}
