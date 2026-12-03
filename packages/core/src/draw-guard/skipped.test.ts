// Revize 34-1: vadný prvek nebo kóta nesmí zrušit kresbu celého podlaží ani řezu. Vadný model nejde postavit
// příkazy (ty odkazy uklízejí) – vzniká jen ze souboru; proto se tu ukázkový dům kazí přímo v datech.
import { beforeAll, describe, expect, it } from 'vitest';
import { DrawingCache } from '../draw-cache/cache.ts';
import type { Drawing, Primitive } from '../drawing/primitives.ts';
import { sequentialIds } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { skippedDrawings } from '../queries/drawing-skipped.ts';
import { buildSample, findSample } from '../samples/index.ts';
import { drawSection } from '../section/draw.ts';
import { drawView } from '../view/draw-view.ts';
import { allWalls } from '../wall/queries.ts';
import { each, group, SkipLog } from './skip-log.ts';

let house: Model;
beforeAll(() => {
  house = buildSample(findSample('dum')!, sequentialIds());
});

const idsOf = (d: Drawing) => new Set(d.primitives.map((p) => p.source.elementId ?? p.source.dimensionId));
const must = <T>(v: T | undefined): T => {
  if (v === undefined) throw new Error('V ukázce chybí očekávaný záznam');
  return v;
};
/**
 * Kóta navázaná na neexistující stěnu (28-1) – jako po načtení souboru s visícím odkazem. `alone` ji vyjme ze
 * zarovnané řady (řada se rozvrhuje společně, viz test níže).
 */
function withBadDimension(m: Model, alone = true) {
  const d = must(Object.values(m.dimensions).find((x) => x.kind === 'linear' && x.alignGroupId));
  const view = must(Object.values(m.views).find((v) => v.storeyId === d.storeyId));
  const refs = d.refs.map((r) => ('wallId' in r ? { ...r, wallId: 'neni' } : r));
  const broken = { ...d, refs, ...(alone ? { alignGroupId: null } : {}) };
  const bad = { ...m, dimensions: { ...m.dimensions, [d.id]: broken } } as Model;
  return { bad, dimId: d.id, viewId: view.id, row: d.alignGroupId };
}
/** Stěna s neexistujícím typem (10-3). */
function withUntypedWall(m: Model) {
  const view = must(Object.values(m.views)[0]);
  const wall = must(allWalls(m).find((w) => w.storeyId === view.storeyId));
  const bad = { ...m, elements: { ...m.elements, [wall.id]: { ...wall, typeId: 'neni' } } } as Model;
  return { bad, wallId: wall.id, viewId: view.id };
}

describe('revize 34-1: vadný prvek nezruší kresbu', () => {
  it('revize 34-1: zdravý model nemá žádný nevykreslený prvek (půdorysy i řezy)', () => {
    for (const v of Object.values(house.views)) expect(drawView(house, v.id).skipped).toEqual([]);
    for (const s of Object.values(house.sections)) expect(drawSection(house, s.id).skipped).toEqual([]);
  });

  it('revize 34-1 / 28-1: kóta s neplatným odkazem se přeskočí, zbytek podlaží se nakreslí', () => {
    const { bad, dimId, viewId } = withBadDimension(house);
    const good = drawView(house, viewId);
    const d = drawView(bad, viewId);
    expect(d.skipped).toEqual([{ kind: 'dimension', id: dimId, reason: 'Stěna neni neexistuje' }]);
    expect(idsOf(d).has(dimId)).toBe(false);
    // Model (vše kromě kót) je nakreslený stejně jako ve zdravém domě, ostatní kóty zůstaly.
    const noDims = (x: Drawing): Primitive[] => x.primitives.filter((p) => !p.source.dimensionId);
    expect(noDims(d)).toEqual(noDims(good));
    const dims = (x: Drawing) => new Set(x.primitives.flatMap((p) => p.source.dimensionId ?? []));
    expect(dims(d).size).toBe(dims(good).size - 1);
  });

  it('revize 34-1 / 28-1: kóta v zarovnané řadě vezme s sebou jen svou řadu (řada se rozvrhuje společně)', () => {
    const { bad, dimId, viewId, row } = withBadDimension(house, false);
    const skipped = drawView(bad, viewId).skipped ?? [];
    expect(skipped.map((s) => s.id)).toContain(dimId);
    for (const s of skipped) expect(bad.dimensions[must(s.id ?? undefined)]?.alignGroupId).toBe(row);
    const inRow = Object.values(bad.dimensions).filter((x) => x.alignGroupId === row).length;
    expect(skipped.length).toBeLessThanOrEqual(inRow);
  });

  it('revize 34-1 / 10-3: stěna bez typu se přeskočí, ostatní stěny, desky a kóty se nakreslí', () => {
    const { bad, wallId, viewId } = withUntypedWall(house);
    const d = drawView(bad, viewId);
    expect(d.skipped?.[0]).toEqual({ kind: 'wall', id: wallId, reason: 'Typ stěny neni neexistuje' });
    const drawn = idsOf(d);
    expect(drawn.has(wallId)).toBe(false);
    const others = allWalls(house).filter(
      (w) => w.storeyId === bad.views[viewId]?.storeyId && w.id !== wallId,
    );
    expect(others.filter((w) => drawn.has(w.id)).length).toBeGreaterThan(5);
    // Co na vadné stěně viselo (otvory, kóty, značky), je v seznamu také – nic nezmizí potichu.
    for (const s of d.skipped ?? []) expect(s.reason).toMatch(/neexistuje/);
  });

  it('revize 34-1: kóta s neplatným odkazem i stěna bez typu najednou – podlaží i řezy se vykreslí bez nich', () => {
    const a = withBadDimension(house);
    const b = withUntypedWall(a.bad);
    for (const v of Object.values(b.bad.views)) expect(() => drawView(b.bad, v.id)).not.toThrow();
    const d = drawView(b.bad, a.viewId);
    expect(d.primitives.length).toBeGreaterThan(100);
    for (const s of Object.values(b.bad.sections)) {
      const sd = drawSection(b.bad, s.id);
      expect(sd.skipped).toContainEqual({ kind: 'wall', id: b.wallId, reason: 'Typ stěny neni neexistuje' });
      expect(idsOf(sd).has(b.wallId)).toBe(false);
      expect(sd.primitives.length).toBeGreaterThan(10);
    }
  });

  it('revize 34-1: otvor s neexistujícím hostitelem se přeskočí', () => {
    const o = must(Object.values(house.openings).find((x) => x.variant.kind === 'main'));
    const view = must(Object.values(house.views).find((v) => v.storeyId === o.storeyId));
    const bad = { ...house, openings: { ...house.openings, [o.id]: { ...o, hostId: 'neni' } } } as Model;
    const d = drawView(bad, view.id);
    expect(d.skipped).toContainEqual({ kind: 'opening', id: o.id, reason: 'Stěna neni neexistuje' });
    expect(d.primitives.length).toBeGreaterThan(100);
  });

  it('revize 34-1: seznam nevykreslených jde s kresbou i přes mezipaměť kresby (revize 54-1)', () => {
    const { bad, dimId, viewId } = withBadDimension(house);
    const cache = new DrawingCache();
    const first = cache.view(bad, viewId);
    expect(first.skipped?.map((s) => s.id)).toEqual([dimId]);
    expect(cache.view(bad, viewId)).toBe(first);
    expect(cache.stats).toMatchObject({ view: 1, hits: 1 });
    expect(cache.view(house, viewId).skipped).toEqual([]);
  });

  it('revize 34-1: dotaz drawing.skipped vrátí kresby, kde něco chybí, s druhem, id a důvodem', () => {
    expect(skippedDrawings(house)).toMatchObject({ ok: true, drawings: [] });
    const { bad, dimId, viewId } = withBadDimension(house);
    const r = skippedDrawings(bad);
    expect(r.ok).toBe(false);
    expect(r.checked).toBe(Object.keys(bad.views).length + Object.keys(bad.sections).length);
    expect(r.drawings).toEqual([
      {
        target: 'view',
        id: viewId,
        name: bad.views[viewId]?.name,
        skipped: [{ kind: 'dimension', id: dimId, reason: 'Stěna neni neexistuje' }],
      },
    ]);
    expect(skippedDrawings(bad, { sectionId: must(Object.keys(bad.sections)[0]) })).toMatchObject({
      ok: true,
      checked: 1,
    });
  });
});

describe('revize 34-1: záznamník nevykreslených prvků', () => {
  it('revize 34-1: prvek zapíše jednou; chyba celého druhu má id null; bez záznamníku chyba letí dál', () => {
    const log = new SkipLog();
    const boom = (x: { id: string }): number[] => {
      if (x.id === 'b') throw new Error('vadný');
      return [1];
    };
    expect([{ id: 'a' }, { id: 'b' }, { id: 'b' }].flatMap(each(log, 'slab', boom))).toEqual([1]);
    expect(
      group(log, 'room', () => {
        throw new Error('společný výpočet');
      }),
    ).toEqual([]);
    expect(log.items).toEqual([
      { kind: 'slab', id: 'b', reason: 'vadný' },
      { kind: 'room', id: null, reason: 'společný výpočet' },
    ]);
    expect(() => [{ id: 'b' }].flatMap(each(undefined, 'slab', boom))).toThrow('vadný');
  });
});
