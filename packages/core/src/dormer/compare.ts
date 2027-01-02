// Složit zpět na vikýř: čím se díly v modelu liší od spočítaného vikýře (nález z vydání 6, 1. 1. 2027 – „napsat, co přesně
// nesedí“) – po mírách do seznamu odchylek (deviations.ts) i jako text do hlášky. Model nemění.
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import type { Roof } from '../roof/types.ts';
import type { Wall } from '../wall/types.ts';
import { wallFootprint } from '../wall-roof/footprint.ts';
import type { Vec2 } from '../geometry/index.ts';
import type { Measured } from './measure.ts';
import { partTitle } from './part-names.ts';
import { along, inward, type DormerPieces } from './recognize.ts';
import type { DormerPart } from './types.ts';

/** Menší rozdíl je zaokrouhlení (mm, °). */
const TOL = { mm: 1, '°': 0.01 } as const;
/** Kolik nejvýraznějších rozdílů se u dílu vypíše. */
const MOST = 3;
const CORNERS = 'počet rohů';
export const LENGTH = 'délka';

const round = (v: number, unit: keyof typeof TOL) =>
  (unit === 'mm' ? String(Math.round(v)) : String(Math.round(v * 100) / 100)).replace('.', ',');

/** Jedna míra dílu: v modelu, podle vikýře a rozdíl (u typu a počtu rohů rozdíl není). */
export interface Diff {
  readonly name: string;
  readonly has: number | string;
  readonly due: number | string;
  readonly diff: number | null;
  readonly unit: keyof typeof TOL | '';
}

/** Rozdíl jedné míry, při shodě nic. */
export function measure(name: string, has: number, due: number, unit: keyof typeof TOL = 'mm'): Diff[] {
  const diff = Math.abs(has - due);
  return diff <= TOL[unit] ? [] : [{ name, has, due, diff, unit }];
}

/** „délka 4050 mm, vychází 4112 mm (rozdíl 62 mm)“ */
function sentence({ name, has, due, diff, unit }: Diff): string {
  if (diff === null || unit === '' || typeof has === 'string' || typeof due === 'string')
    return name === CORNERS ? `má ${has} rohů místo ${due}` : `${name} ${has} místo ${due}`;
  const say = (v: number) => `${round(v, unit)} ${unit}`;
  return `${name} ${say(has)}, vychází ${say(due)} (rozdíl ${say(diff)})`;
}

/** Nejvýraznější rozdíl první: typ a počet rohů, sklon, pak milimetry. */
const weight = (f: Diff) => (f.diff === null ? Infinity : f.unit === 'mm' ? f.diff : 1e6);

/** Rozsah bodů podél okapu hlavní střechy (s) a od něj do střechy (v). */
export function extent(p: DormerPieces, pts: readonly Vec2[]) {
  const [s, v] = [pts.map((q) => along(p.edge, q)), pts.map((q) => inward(p.edge, q))];
  return { s0: Math.min(...s), s1: Math.max(...s), v0: Math.min(...v), v1: Math.max(...v) };
}

type Found = Diff[];

const typed = (names: Model['wallTypes'] | Model['roofTypes'], has: Id, due: Id): Found =>
  has === due
    ? []
    : [{ name: 'typ', has: names[has]?.name ?? '?', due: names[due]?.name ?? '?', diff: null, unit: '' }];

/** Posun podél okapu: o kolik je střed dílu jinde, než vychází. */
const sideways = (a: { s0: number; s1: number }, b: { s0: number; s1: number }) =>
  measure('posun podél okapu', (a.s0 + a.s1 - b.s0 - b.s1) / 2, 0);

const TOPS = { height: 'pevná výška', storey: 'podle podlaží', slab: 'podle desky' } as const;

/** Uložený spodek a výška stěny, které se složením přepíšou (tvar drží střecha, výměry a info box je čtou). */
export function heightDiffs(has: Wall, due: Wall): Diff[] {
  const [a, b] = [has.height.top, due.height.top];
  const top: Diff[] =
    a.kind === 'height' && b.kind === 'height'
      ? measure('zadaná výška stěny', a.value, b.value)
      : a.kind === b.kind
        ? []
        : [{ name: 'zadaný vršek stěny', has: TOPS[a.kind], due: TOPS[b.kind], diff: null, unit: '' }];
  const base = has.roofBase ? measure('spodek', has.height.baseOffset, due.height.baseOffset) : [];
  return [...base, ...top];
}

function wallDiffs(m: Model, p: DormerPieces, key: 'front' | 'cheekA' | 'cheekB', due: Wall): Found {
  const has = p[key];
  const a = extent(p, wallFootprint(m, has));
  const b = extent(p, [due.path.start, due.path.end]);
  const line = extent(p, [has.path.start, has.path.end]);
  const own: Found =
    key === 'front'
      ? [
          ...measure('vnější líc od okapu', a.v0, b.v0),
          ...measure(LENGTH, a.s1 - a.s0, b.s1 - b.s0),
          ...sideways(line, b),
        ]
      : [
          ...measure(
            'odsazení vnějšího líce od kraje vikýře',
            key === 'cheekA' ? a.s0 - b.s0 : b.s0 - a.s1,
            0,
          ),
          ...measure(LENGTH, a.v1 - a.v0, b.v1 - b.v0),
          ...measure('začátek od okapu', line.v0, b.v0),
        ];
  const level =
    has.roofBase || due.roofBase ? [] : measure('spodek', has.height.baseOffset, due.height.baseOffset);
  return [...typed(m.wallTypes, has.typeId, due.typeId), ...own, ...level];
}

function roofDiffs(m: Model, p: DormerPieces, due: Roof): Found {
  const [a, b] = [extent(p, p.roof.outline), extent(p, due.outline)];
  const edge = (i: number) => p.roof.edges[(p.eave + i) % p.roof.edges.length];
  return [
    ...typed(m.roofTypes, p.roof.typeId, due.typeId),
    ...measure('šířka', a.s1 - a.s0, b.s1 - b.s0),
    ...sideways(a, b),
    ...measure('přední hrana od okapu', a.v0, b.v0),
    ...measure('zadní hrana od okapu', a.v1, b.v1),
    ...measure('výška', p.roof.refOffset, due.refOffset),
    ...measure('sklon', edge(0)?.slope ?? 0, due.edges[0]?.slope ?? 0, '°'),
    ...measure('přesah vlevo', edge(3)?.overhang ?? 0, due.edges[3]?.overhang ?? 0),
    ...measure('přesah vpravo', edge(1)?.overhang ?? 0, due.edges[1]?.overhang ?? 0),
  ];
}

function holeDiffs(p: DormerPieces, due: readonly Vec2[]): Found {
  const [a, b] = [extent(p, p.hole.outline), extent(p, due)];
  const n = p.hole.outline.length;
  // Otvor začíná až za okrajem střechy; o kolik, na tvaru nic nemění.
  const start = (v: number) => Math.max(v, -p.edge.overhang);
  return [
    ...(n === due.length ? [] : [{ name: CORNERS, has: n, due: due.length, diff: null, unit: '' as const }]),
    ...measure('šířka', a.s1 - a.s0, b.s1 - b.s0),
    ...sideways(a, b),
    ...measure('začátek od okapu', start(a.v0), start(b.v0)),
    ...measure('konec od okapu', a.v1, b.v1),
  ];
}

/** Rozdíly jednoho dílu, nejvýraznější první. */
export function partDiffs(m: Model, p: DormerPieces, x: Pick<Measured, 'parts'>, key: DormerPart): Diff[] {
  const of = (): Found => {
    if (key === 'roof') return roofDiffs(m, p, x.parts.roof);
    if (key === 'hole') return holeDiffs(p, x.parts.hole.outline);
    const due = x.parts.walls.find((w) => w.generator?.key === key);
    return due ? wallDiffs(m, p, key, due) : [];
  };
  return of().sort((a, b) => weight(b) - weight(a) || 0);
}

/** Rozdíly dílů po větách: „Čelo vikýře: délka 3600 mm, vychází 3000 mm (rozdíl 600 mm).“ */
export function describeChanges(m: Model, p: DormerPieces, x: Measured): string {
  return x.changed
    .map((key) => {
      const found = partDiffs(m, p, x, key).slice(0, MOST).map(sentence);
      const what = found.length ? found.join('; ') : 'míry sedí, liší se připojení nebo vztažná čára';
      return `${partTitle(key)}: ${what}.`;
    })
    .join(' ');
}

/** Vikýř se nevejde do roviny střechy, i když v modelu stojí: jeho střecha je nakreslená kratší, než vychází. */
export function shorterRoof(p: DormerPieces, x: Measured): string {
  const [a, b] = [extent(p, p.roof.outline), extent(p, x.parts.roof.outline)];
  if (a.v1 > b.v1 - TOL.mm) return '';
  return (
    `V modelu se šířka ${round(a.s1 - a.s0, 'mm')} mm vejde jen proto, že střecha vikýře končí o ` +
    `${round(b.v1 - a.v1, 'mm')} mm dřív, než vychází ze sklonu a výšky. `
  );
}
