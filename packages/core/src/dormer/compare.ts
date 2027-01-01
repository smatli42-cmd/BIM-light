// Složit zpět na vikýř: čím se díly v modelu liší od spočítaného vikýře (nález z vydání 6, 1. 1. 2027 – „napsat, co přesně
// nesedí“). Jen text do hlášky, model nemění.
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

const round = (v: number, unit: keyof typeof TOL) =>
  (unit === 'mm' ? String(Math.round(v)) : String(Math.round(v * 100) / 100)).replace('.', ',');

/** „délka 4050 mm, vychází 4112 mm (rozdíl 62 mm)“, při shodě nic. */
function measure(name: string, has: number, due: number, unit: keyof typeof TOL = 'mm') {
  const d = Math.abs(has - due);
  if (d <= TOL[unit]) return [];
  const say = (v: number) => `${round(v, unit)} ${unit}`;
  return [
    { d: unit === 'mm' ? d : 1e6, text: `${name} ${say(has)}, vychází ${say(due)} (rozdíl ${say(d)})` },
  ];
}

/** Rozsah bodů podél okapu hlavní střechy (s) a od něj do střechy (v). */
function extent(p: DormerPieces, pts: readonly Vec2[]) {
  const [s, v] = [pts.map((q) => along(p.edge, q)), pts.map((q) => inward(p.edge, q))];
  return { s0: Math.min(...s), s1: Math.max(...s), v0: Math.min(...v), v1: Math.max(...v) };
}

type Found = { d: number; text: string }[];

const typed = (names: Model['wallTypes'] | Model['roofTypes'], has: Id, due: Id): Found =>
  has === due
    ? []
    : [{ d: Infinity, text: `typ ${names[has]?.name ?? '?'} místo ${names[due]?.name ?? '?'}` }];

function wallDiffs(m: Model, p: DormerPieces, key: 'front' | 'cheekA' | 'cheekB', due: Wall): Found {
  const has = p[key];
  const a = extent(p, wallFootprint(m, has));
  const b = extent(p, [due.path.start, due.path.end]);
  const own: Found =
    key === 'front'
      ? [...measure('vnější líc od okapu', a.v0, b.v0), ...measure('délka', a.s1 - a.s0, b.s1 - b.s0)]
      : [
          ...measure(
            'odsazení vnějšího líce od kraje vikýře',
            key === 'cheekA' ? a.s0 - b.s0 : b.s0 - a.s1,
            0,
          ),
          ...measure('délka', a.v1 - a.v0, b.v1 - b.v0),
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
  return [
    ...(n === due.length ? [] : [{ d: Infinity, text: `má ${n} rohů místo ${due.length}` }]),
    ...measure('šířka', a.s1 - a.s0, b.s1 - b.s0),
    ...measure('začátek od okapu', a.v0, b.v0),
    ...measure('konec od okapu', a.v1, b.v1),
  ];
}

/** Rozdíly dílů po větách: „Čelo vikýře: délka 3600 mm, vychází 3000 mm (rozdíl 600 mm).“ */
export function describeChanges(m: Model, p: DormerPieces, x: Measured): string {
  const of = (key: DormerPart): Found => {
    if (key === 'roof') return roofDiffs(m, p, x.parts.roof);
    if (key === 'hole') return holeDiffs(p, x.parts.hole.outline);
    const due = x.parts.walls.find((w) => w.generator?.key === key);
    return due ? wallDiffs(m, p, key, due) : [];
  };
  return x.changed
    .map((key) => {
      const found = of(key)
        .sort((a, b) => b.d - a.d)
        .slice(0, MOST)
        .map((f) => f.text);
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
