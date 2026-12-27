// Předlohy nového podhledu (maketa podhledů, stav #novy, funkce `zaloz`) a uložení hotového podhledu jako předlohy.
import { describe, expect, it } from 'vitest';
import { vec } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import { CEILING_QUERIES } from '../queries/ceilings.ts';
import { isCeilingPreset } from './preset-schema.ts';
import { CEILING_PRESETS, type CeilingPreset } from './presets.ts';
import { center, tablesUnder } from './level-snap.ts';
import { ceilingSummary } from './summary.ts';
import { flat, living } from './testing.ts';

const P = 'navrh-podhledy maketa předlohy';
type Flat = ReturnType<typeof flat>;

const heights = (t: Flat, id: Id) =>
  ceilingSummary(t.f.model, t.ceiling(id)).levels.map((l) => [l.name, Math.round(l.clearHeight)]);
const boxOfLevel = (t: Flat, id: Id) => ceilingSummary(t.f.model, t.ceiling(id)).levels[1]?.box;
const edges = (t: Flat, id: Id) => ceilingSummary(t.f.model, t.ceiling(id)).edges.map((e) => e.type.kind);

describe(P, () => {
  it(`${P}: Pás s LED = pás 500 o 150 níž a mezi výškami LED kaslík, jedním krokem Zpět`, () => {
    const t = flat();
    const id = t.add({ clearHeight: 2650, preset: 'band' });
    expect(heights(t, id)).toEqual([
      ['Základní', 2650],
      ['Pás po obvodu', 2500],
    ]);
    expect(edges(t, id)).toEqual(['led']);
  });

  it(`${P}: Zvýšený střed = zadaná výška patří středu 900 od stěn, okraj je o 150 níž`, () => {
    const t = flat();
    const id = t.add({ clearHeight: 2650, preset: 'raise' });
    expect(heights(t, id)).toEqual([
      ['Základní', 2500],
      ['Zvýšený střed', 2650],
    ]);
    expect(boxOfLevel(t, id)?.gaps).toEqual({ left: 900, right: 900, top: 900, bottom: 900 });
    expect(edges(t, id)).toEqual(['led']);
  });

  it(`${P}: Nad linkou = 3600 × 1500 v levém horním rohu ve výšce 2 400; při nižším podhledu o 200 níž`, () => {
    const t = flat();
    const id = t.add({ clearHeight: 2650, preset: 'drop' });
    expect(heights(t, id)[1]).toEqual(['Nad linkou', 2400]);
    expect(boxOfLevel(t, id)).toMatchObject({ width: 3600, depth: 1500, gaps: { left: 0, top: 0 } });
    const low = flat();
    expect(heights(low, low.add({ clearHeight: 2300, preset: 'drop' }))[1]).toEqual(['Nad linkou', 2100]);
  });

  it(`${P}: Ostrůvek = 1800 × 900 nad stolem, bez stolu uprostřed místnosti`, () => {
    const t = flat();
    const id = t.add({ clearHeight: 2650, preset: 'island' });
    expect(boxOfLevel(t, id)).toMatchObject({ width: 1800, depth: 900, gaps: { left: 2700, right: 2700 } });
    const s = flat();
    s.f.run('item.place', { storeyId: s.f.storeyId, template: 'table', point: vec(2000, 3000) });
    const probe = s.add({ clearHeight: 2650 });
    const [table] = tablesUnder(s.f.model, s.ceiling(probe));
    const at = center(table?.box ?? { x0: 0, y0: 0, x1: 0, y1: 0 });
    s.f.run('ceiling.delete', { ceilingIds: [probe] });
    const over = s.add({ clearHeight: 2650, preset: 'island' });
    const gaps = boxOfLevel(s, over)?.gaps;
    expect([Math.round((gaps?.left ?? 0) + 900), Math.round((gaps?.bottom ?? 0) + 450)]).toEqual([
      at.x,
      at.y,
    ]);
  });

  it(`${P}: výška zadaná pod stropem zůstane u všech úrovní pod stropem`, () => {
    const t = flat();
    const c = t.ceiling(t.add({ drop: 150, preset: 'band' })).ceiling;
    expect([c.height, c.levels?.[0]?.height]).toEqual([
      { from: 'slab', value: 150 },
      { from: 'slab', value: 300 },
    ]);
  });

  it(`${P}: každá vestavěná předloha sedne i do malé místnosti a projde kontrolou tvaru`, () => {
    for (const [key, preset] of Object.entries(CEILING_PRESETS)) {
      expect(isCeilingPreset(preset), key).toBe(true);
      const t = flat();
      const id = t.add({ points: smallRoom, clearHeight: 2600, preset: key });
      expect(t.ceiling(id).boards.length, key).toBeGreaterThan(0);
    }
  });
});

const smallRoom = [
  { x: 1000, y: 1000 },
  { x: 2600, y: 1000 },
  { x: 2600, y: 2200 },
  { x: 1000, y: 2200 },
];

const asPreset = (t: Flat, ceilingId: Id, name = 'Obývák'): CeilingPreset =>
  CEILING_QUERIES[0].run(t.f.model, { ceilingId, name }) as CeilingPreset;

describe(`${P} vlastní`, () => {
  it(`${P}: hotový obývák uložený jako předloha založí v téže místnosti stejný podhled`, () => {
    const t = living();
    t.f.run('window.place', { wallId: t.walls[3], template: 'okno-1k', offset: 2000 });
    const before = ceilingSummary(t.f.model, t.ceiling(t.ceilingId));
    const recipe = JSON.parse(JSON.stringify(asPreset(t, t.ceilingId))) as Record<string, unknown>;
    expect(isCeilingPreset(recipe)).toBe(true);
    t.f.run('ceiling.delete', { ceilingIds: [t.ceilingId] });
    const id = t.add({ clearHeight: 2650, recipe });
    const after = ceilingSummary(t.f.model, t.ceiling(id));
    const rows = (x: typeof before) => ({
      levels: x.levels.map((l) => [l.name, Math.round(l.clearHeight), Math.round(l.area / 1e4)]),
      edges: x.edges.map((e) => [e.type.kind, Math.round(e.length)]).sort(),
      walls: x.wallEdges.map((e) => [e.facing, e.type.kind]).sort(),
    });
    expect(rows(after)).toEqual(rows(before));
  });

  it(`${P}: předloha nese rozdíl výšek, takže v místnosti s jinou výškou platí jinak`, () => {
    const t = living();
    const recipe = asPreset(t, t.ceilingId);
    const b = flat();
    const id = b.add({ clearHeight: 2600, recipe });
    expect(heights(b, id).map(([, h]) => h)).toEqual([2600, 2450, 2350, 2350]);
  });

  it(`${P}: předloha nese míry kaslíku jen téhle hrany a skladbu úrovně; výjimka jednoho úseku na celou hranu nepřejde`, () => {
    const t = living();
    const { ceilingId, band } = t;
    const led = t.sum().edges.find((e) => e.type.kind === 'led')?.type.id;
    const [wide] = t.f.run('ceilingEdgeType.duplicate', { edgeTypeId: led });
    t.f.run('ceilingEdgeType.update', { edgeTypeId: wide, width: 180 });
    t.f.run('ceiling.setEdge', { ceilingId, a: band, b: 'base', edge: wide });
    const runs = t.sum().edges.find((e) => e.type.id === wide)?.runs ?? [];
    const short = [...runs].sort((a, b) => a.length - b.length)[0];
    t.f.run('ceiling.setEdge', { ceilingId, a: band, b: 'base', at: short?.at, edge: 'sloped' });
    t.f.run('ceiling.updateLevel', { ceilingId, levelId: t.island, typeId: 'po3' });
    const recipe = asPreset(t, ceilingId);
    const ends = (x: Flat, id: Id) =>
      ceilingSummary(x.f.model, x.ceiling(id))
        .edges.filter((e) => e.type.kind !== 'straight')
        .map((e) => [e.type.kind, e.type.width])
        .sort();
    // V téže místnosti se použijí druhy z projektu, v jiném projektu vzniknou se stejnými mírami.
    const types = Object.keys(t.f.model.ceilingEdgeTypes).length;
    t.f.run('ceiling.delete', { ceilingIds: [ceilingId] });
    const again = t.add({ clearHeight: 2650, recipe });
    expect(ends(t, again)).toEqual([
      ['led', 100],
      ['led', 180],
    ]);
    expect(Object.keys(t.f.model.ceilingEdgeTypes)).toHaveLength(types);
    expect(t.ceiling(again).ceiling.levels?.filter((l) => l.typeId)).toHaveLength(1);
    const b = flat();
    expect(ends(b, b.add({ clearHeight: 2650, recipe }))).toEqual(ends(t, again));
  });

  it(`${P}: předloha se špatným údajem se odmítne česky a v úložišti prohlížeče se přeskočí`, () => {
    const [level] = CEILING_PRESETS.band.levels;
    for (const bad of [{ name: 5 }, { band: 'x' }, { clear: null }, { table: 1 }, { radius: '3' }]) {
      const recipe = { ...CEILING_PRESETS.band, levels: [{ ...level, ...bad }] };
      expect(isCeilingPreset(recipe)).toBe(false);
      expect(() => flat().add({ recipe })).toThrow(/Předloha nemá platný tvar.*recipe\.levels\[0\]/);
    }
  });

  it(`${P}: neplatný tvar předlohy nebo předloha i vestavěná zároveň se odmítne`, () => {
    const t = flat();
    for (const p of [{ recipe: { name: 'x' } }, { preset: 'band', recipe: { ...CEILING_PRESETS.band } }])
      expect(() => t.add(p)).toThrow();
  });
});
