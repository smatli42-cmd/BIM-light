// Testovací scéna – složit vikýř s odchylkami (přání z praxe 2. 1. 2027): valbový dům se třemi odpojenými a ručně
// upravenými vikýři, každý nesedí jinak. Obecné míry z praxe, dům je vymyšlený. Jen příkazy z registru.
import { vec, type Vec2 } from '../geometry/index.ts';
import type { Wall } from '../wall/types.ts';
import type { Sample, SampleContext } from './types.ts';

const LENGTH = 28600;
const DEPTH = 19000;
const KNEE = 1000;
const PARTS = ['front', 'cheekA', 'cheekB', 'roof', 'hole'] as const;

export type OddDormer = Readonly<Record<(typeof PARTS)[number], string>>;

/** Odpojený vikýř: id dílů a bod ze souřadnic okapu (s podél něj, v do střechy). */
interface Loose {
  readonly ids: OddDormer;
  readonly at: (s: number, v: number) => Vec2;
}

const south = (s: number, v: number) => vec(s, v);
const north = (s: number, v: number) => vec(LENGTH - s, DEPTH - v);

/** Vloží vikýř v líci fasády, odpojí ho a vrátí jeho díly. */
function loose(c: SampleContext, roofId: string, edge: number, settings: Record<string, unknown>): Loose {
  const [id = ''] = c.run('dormer.create', {
    ...{ roofId, edge, front: 'facade', eaveDistance: 0, roofTo: 'slope', slope: 3 },
    ...{ overhangFront: 400, overhangSide: 150, ...settings },
  });
  const all = [...Object.values(c.model.elements), ...Object.values(c.model.slabOpenings)];
  const own = all.filter((e) => e.generator?.generatorId === id);
  const ids = Object.fromEntries(
    PARTS.map((k) => [k, own.find((e) => e.generator?.key === k)?.id ?? '']),
  ) as unknown as OddDormer;
  c.run('dormer.detach', { dormerIds: [id] });
  return { ids, at: edge ? north : south };
}

/** Zkrátí bočnice vzadu o `by`. */
function shorten(c: SampleContext, { ids }: Loose, by: number) {
  for (const [wallId, end] of [
    [ids.cheekA, 'start'],
    [ids.cheekB, 'end'],
  ] as const) {
    const { path } = c.model.elements[wallId] as Wall;
    const [back, front] = end === 'start' ? [path.start, path.end] : [path.end, path.start];
    c.run('wall.moveEndpoint', {
      ...{ wallId, end },
      point: vec(back.x, back.y + Math.sign(front.y - back.y) * by),
    });
  }
}

/** Šířka 3,6 m: čelo předsazené o 120 mm před okap, kratší bočnice, konec otvoru o 2 mm jinde. */
function facadeDormer(c: SampleContext, roofId: string): OddDormer {
  const window = { count: 1, template: 'okno-2k', sill: 900 };
  const d = loose(c, roofId, 2, { along: 9000, width: 3600, frontHeight: 2700, window });
  c.run('wall.move', { wallIds: [d.ids.front], vector: vec(0, 120) });
  shorten(c, d, 62);
  const hole = c.model.slabOpenings[d.ids.hole];
  const back = Math.min(...(hole?.outline ?? []).map((p) => p.y));
  const outline = (hole?.outline ?? []).map((p) => (p.y === back ? vec(p.x, p.y - 2) : p));
  c.run('slabOpening.setOutline', { openingId: d.ids.hole, outline });
  return d.ids;
}

/** Šířka 19,31 m: do roviny se vejde jen proto, že střecha vikýře končí o 533 mm dřív; otvor má osm rohů. */
function wideDormer(c: SampleContext, roofId: string): OddDormer {
  const window = { count: 9, template: 'okno-2k', sill: 900 };
  const d = loose(c, roofId, 0, { along: LENGTH / 2, width: 18000, frontHeight: 2777, window });
  const [s0, s1] = [LENGTH / 2 - 9655, LENGTH / 2 + 9655];
  c.run('wall.move', { wallIds: [d.ids.cheekA], vector: vec(-655, 0) });
  c.run('wall.move', { wallIds: [d.ids.cheekB], vector: vec(655, 0) });
  shorten(c, d, 223);
  const roof = c.model.elements[d.ids.roof];
  const end = roof?.category === 'roof' ? Math.max(...roof.outline.map((p) => p.y)) - 533 : 0;
  const box = [d.at(s0, 0), d.at(s1, 0), d.at(s1, end), d.at(s0, end)];
  c.run('roof.setOutline', { roofId: d.ids.roof, outline: box });
  const back = Math.max(...(c.model.slabOpenings[d.ids.hole]?.outline ?? []).map((p) => p.y));
  const [v, x] = [back - 500, 400];
  const right = [vec(s1, -600), vec(s1, v), vec(s1 - x, v), vec(s1 - x, back)];
  const left = [vec(s0 + x, back), vec(s0 + x, v), vec(s0, v), vec(s0, -600)];
  c.run('slabOpening.setOutline', { openingId: d.ids.hole, outline: [...right, ...left] });
  // Výřez nadezdívky pod čelem v nové šířce.
  const gaps = Object.values(c.model.openings).filter((x) => x.kind === 'through' && !x.fill);
  c.run('opening.update', { openingIds: gaps.map((o) => o.id), width: 19310, anchor: 'center' });
  return d.ids;
}

/** Vikýř u schodiště: střecha obkreslená až po okraj přesahu, bočnice stojí 400 mm od jejího kraje. */
function stairDormer(c: SampleContext, roofId: string): OddDormer {
  const window = { count: 1, template: 'okno-2k', sill: 900 };
  const d = loose(c, roofId, 2, { along: 18000, width: 3000, frontHeight: 2700, overhangSide: 400, window });
  const roof = c.model.elements[d.ids.roof];
  if (roof?.category !== 'roof') return d.ids;
  const outline = roof.outline.map((p) => vec(p.x + (p.x > LENGTH - 18000 ? 400 : -400), p.y));
  const edges = roof.edges.map((e) => (e.kind === 'gable' ? { ...e, overhang: 0 } : e));
  c.run('roof.setOutline', { roofId: d.ids.roof, outline, edges });
  return d.ids;
}

/** Dům se třemi vikýři, které bez potvrzení složit nejdou. */
export function oddDormers(c: SampleContext): { facade: OddDormer; wide: OddDormer; stair: OddDormer } {
  const walls = c.run('wall.chain', {
    ...{ storeyId: c.storeyId, typeId: c.type('Zdivo 300'), closed: true },
    points: [vec(LENGTH, 0), vec(LENGTH, DEPTH), vec(0, DEPTH), vec(0, 0)],
    height: { baseStoreyId: c.storeyId, baseOffset: 0, top: { kind: 'height', value: KNEE } },
  });
  const [roofId = ''] = c.run('roof.create', {
    storeyId: c.storeyId,
    typeId: Object.values(c.model.roofTypes).find((t) => t.mark === 'R1')?.id ?? '',
    rect: { a: vec(0, 0), b: vec(LENGTH, DEPTH) },
    ...{ shape: 'hip', slope: 22, refOffset: KNEE },
  });
  c.run('wall.attachRoof', { wallIds: walls, roofId });
  return { wide: wideDormer(c, roofId), facade: facadeDormer(c, roofId), stair: stairDormer(c, roofId) };
}

export const DORMER_DEVIATIONS_SCENE: Sample = {
  key: 'slozit-odchylky',
  title: 'Složit vikýř s odchylkami – tři ručně upravené vikýře, každý nesedí jinak',
  kind: 'scena',
  date: '2027-01-02',
  description:
    'Tři odpojené vikýře na valbové střeše (otevři s &flags=slozit-odchylky). Zkus: 1) Klikni dovnitř vikýře šířky ' +
    '3 600 (nahoře vpravo) → info box › Složit zpět na vikýř: ukáže se seznam odchylek, model se nemění. 2) Složit s ' +
    'odchylkami: vikýř je celek, bočnice se dotáhly. 3) Zpět: vše je jako předtím. 4) Totéž u širokého vikýře dole ' +
    '(střecha a otvor zůstanou ruční) a u vikýře se střechou o 400 mm širší (nahoře vlevo).',
  build(c) {
    oddDormers(c);
  },
};
