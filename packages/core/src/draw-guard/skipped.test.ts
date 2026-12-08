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
import { endJoinInfo } from '../junction/join-style.ts';
import { allWallGeometry, wallGeometry } from '../wall/geometry.ts';
import { allConnections, allWalls } from '../wall/queries.ts';
import { wallDrawProblem } from './drawable.ts';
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
 * zarovnané řady (i v řadě vynechá jen sebe, viz test níže).
 */
function withBadDimension(m: Model, alone = true) {
  const linear = Object.values(m.dimensions).flatMap((x) => (x.kind === 'linear' ? [x] : []));
  const d = must(linear.find((x) => x.alignGroupId));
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

  it('revize 34-1 / 28-1: kóta v zarovnané řadě vynechá jen sebe, zbytek řady se nakreslí', () => {
    const { bad, dimId, viewId, row } = withBadDimension(house, false);
    const d = drawView(bad, viewId);
    expect((d.skipped ?? []).map((s) => s.id)).toEqual([dimId]);
    const rest = Object.values(bad.dimensions).filter((x) => x.alignGroupId === row && x.id !== dimId);
    expect(rest.length).toBeGreaterThan(0);
    for (const x of rest) expect(idsOf(d).has(x.id)).toBe(true);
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
    const skipped = [{ kind: 'dimension', id: dimId, reason: 'Stěna neni neexistuje' }];
    expect(r.drawings).toContainEqual({ target: 'view', id: viewId, name: bad.views[viewId]?.name, skipped });
    // Kóta patří podlaží: hlásí ji každý pohled podlaží, kde je vidět (dům má i uložené pohledy 1.NP, SP2).
    for (const d of r.drawings) {
      expect(d.skipped).toEqual(skipped);
      expect(bad.views[d.id]?.storeyId).toBe(bad.views[viewId]?.storeyId);
    }
    expect(skippedDrawings(bad, { sectionId: must(Object.keys(bad.sections)[0]) })).toMatchObject({
      ok: true,
      checked: 1,
    });
  });
});

describe('revize 34-1 / 67-1: stěna bez typu neshodí přichytávání a výběr', () => {
  it('revize 67-1: geometrie stěn podlaží se spočítá bez vadné stěny (dřív výjimka při každém pohybu myši)', () => {
    const { bad, wallId, viewId } = withUntypedWall(house);
    const storeyId = must(bad.views[viewId]).storeyId;
    const geoms = allWallGeometry(bad, storeyId);
    expect(geoms.has(wallId)).toBe(false);
    expect(geoms.size).toBe(allWallGeometry(house, storeyId).size - 1);
    expect(wallDrawProblem(bad, must(allWalls(bad).find((w) => w.id === wallId)))).toBe(
      'Typ stěny neni neexistuje',
    );
    expect(allWalls(house).every((w) => wallDrawProblem(house, w) === null)).toBe(true);
  });

  it('revize 67-1: stěna napojená na vadnou má geometrii i volby napojení (úchyty a značky vybrané stěny)', () => {
    const { bad, wallId } = withUntypedWall(house);
    const joined = allConnections(bad).flatMap((c) =>
      c.relating.wallId === wallId
        ? [c.related.wallId]
        : c.related.wallId === wallId
          ? [c.relating.wallId]
          : [],
    );
    expect(joined.length).toBeGreaterThan(0);
    for (const id of joined) {
      const w = must(allWalls(bad).find((x) => x.id === id));
      expect(wallGeometry(bad, w).outline.length).toBeGreaterThan(2);
      for (const end of ['start', 'end'] as const) expect(endJoinInfo(bad, id, end).style).toBeDefined();
    }
    // Vadná stěna sama: žádné volby napojení (značky se nekreslí), ne výjimka.
    for (const end of ['start', 'end'] as const) expect(endJoinInfo(bad, wallId, end).allowed).toEqual([]);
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
