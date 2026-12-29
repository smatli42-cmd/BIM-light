// Kazety, lamely a akustika (návrh podhledů P9, akceptační list v docs/STAV-podhledy.md): počátek rastru, celé a řezané
// kazety, svítidlo na střed kazety a lamely po jedné.
import { describe, expect, it } from 'vitest';
import { fixtureOf } from '../ceiling-fixture/place.ts';
import { fixtureSpot } from '../ceiling-fixture/preview.ts';
import { tileTaken } from '../ceiling-fixture/tile-spot.ts';
import { polygonsArea } from '../covering/polygon.ts';
import { vec } from '../geometry/index.ts';
import { ceilingIssues } from './check.ts';
import { ceilingBoards } from './edge-bodies.ts';
import { gridJoints, panelCounts, panelGrid, slats, teeStrips, tileSpot } from './panel-grid.ts';
import { ceilingQuantities, sheetQuantities } from './quantities.ts';
import { presetOf } from './presets.ts';
import { ceilingSummary } from './summary.ts';
import { box, flat } from './testing.ts';

const P = 'navrh-podhledy P9';

function tiled(p: Record<string, unknown> = {}) {
  const t = flat();
  const ceilingId = t.add({ clearHeight: 2600, typeId: 'po5', ...p });
  const s = () => t.ceiling(ceilingId);
  const grid = () => {
    const g = panelGrid(s(), 'base');
    if (!g) throw new Error('úroveň nemá rastr');
    return g;
  };
  const start = (gridStart: string) =>
    t.f.run('ceiling.updateLevel', { ceilingId, levelId: 'base', gridStart });
  const near = (list: readonly number[] = []) => list.map((v) => Math.round(v));
  const counts = () => {
    const c = panelCounts(grid());
    return c && { ...c, sides: near(c.sides), ends: near(c.ends) };
  };
  return { ...t, ceilingId, s, grid, start, counts };
}

describe(`${P}: rastr kazet`, () => {
  it(`${P} / 1: od středu má 12 sloupců a kraje 400 mm, celých 84 a řezaných 24`, () => {
    const t = tiled();
    expect(t.counts()).toEqual({
      ...{ start: 'center', columns: 12, rows: 9, whole: 84, cut: 24 },
      ...{ sides: [600, 600], ends: [400, 400] },
    });
    expect(t.s().ceiling).not.toHaveProperty('gridStart');
  });

  it(`${P} / 1: při žádné šířce není krajní kazeta od středu užší než polovina`, () => {
    for (let w = 1300; w <= 3700; w += 50) {
      const t = tiled({ points: box(500, 500, 500 + w, 2900) });
      for (const v of t.counts()?.sides ?? [0]) expect(v, `šířka ${w}`).toBeGreaterThanOrEqual(300);
    }
  });

  it(`${P} / 2: od rohu začíná vlevo nahoře celou kazetou, dole zbude 200 mm; zpět na střed pole v datech není`, () => {
    const t = tiled();
    t.start('corner');
    expect(t.counts()).toEqual({
      ...{ start: 'corner', columns: 12, rows: 9, whole: 96, cut: 12 },
      ...{ sides: [600, 600], ends: [600, 200] },
    });
    t.start('center');
    expect(t.s().ceiling).not.toHaveProperty('gridStart');
    expect(t.counts()?.whole).toBe(84);
  });

  it(`${P} / 2: každá úroveň má svůj počátek a skladba bez kazet ho odmítne`, () => {
    const t = tiled();
    const [levelId] = t.f.run('ceiling.addLevel', {
      ...{ ceilingId: t.ceilingId, kind: 'island', center: vec(3600, 2500), width: 1500, depth: 900 },
    });
    t.f.run('ceiling.updateLevel', { ceilingId: t.ceilingId, levelId, gridStart: 'corner' });
    const levels = ceilingSummary(t.f.model, t.s()).levels;
    expect(levels.map((l) => l.tiles?.start)).toEqual(['center', 'corner']);
    expect(levels[1]?.tiles).toMatchObject({ columns: 3, rows: 2, whole: 2, cut: 4 });
    const plain = { ceilingId: t.ceilingId, levelId, typeId: 'po1', gridStart: 'corner' };
    expect(() => t.f.run('ceiling.updateLevel', plain)).toThrow('kazety');
    // Předloha pro jinou místnost počátek nese.
    expect(presetOf(t.f.model, t.s(), 'x').levels[0]).toMatchObject({ gridStart: 'corner' });
  });

  it(`${P} / 2: předloha s počátkem v rohu ho novému podhledu nastaví`, () => {
    const t = tiled();
    t.start('corner');
    const recipe = presetOf(t.f.model, t.s(), 'Kancelář');
    const id = t.add({ points: box(0, 0, 2500, 2500), clearHeight: 2600, typeId: 'po5', recipe });
    expect(t.ceiling(id).ceiling.gridStart).toBe('corner');
  });

  it(`${P} / 1: šikmo postavený podhled má rastr podle své nejdelší strany`, () => {
    const [c, s] = [Math.cos(0.3), Math.sin(0.3)];
    const turn = (x: number, y: number) => vec(1500 + x * c - y * s, 500 + x * s + y * c);
    const t = tiled({ points: [turn(0, 0), turn(2400, 0), turn(2400, 1200), turn(0, 1200)] });
    expect(t.counts()).toMatchObject({ columns: 4, rows: 2, whole: 8, cut: 0 });
  });

  it(`${P} / 1: kazety kolem ostrůvku se řežou podle jeho obrysu a do plochy se nic neztratí`, () => {
    const t = tiled();
    t.f.run('ceiling.addLevel', {
      ...{ ceilingId: t.ceilingId, kind: 'island', typeId: 'po1' },
      ...{ center: vec(3600, 2500), width: 1300, depth: 1300 },
    });
    // Otvor 1 300 × 1 300: uvnitř zmizí čtyři kazety (2 × 2 od středu jen svisle), okolní jsou řezané.
    const c = t.counts();
    expect((c?.whole ?? 0) + (c?.cut ?? 0)).toBeLessThan(108);
    expect(c?.whole).toBeLessThan(84);
    const inside = gridJoints(t.grid()).filter(([a, b]) => {
      const m = vec((a.x + b.x) / 2, (a.y + b.y) / 2);
      return Math.abs(m.x - 3600) < 640 && Math.abs(m.y - 2500) < 640;
    });
    expect(inside).toEqual([]);
  });

  it(`${P} / 4: výpis na listu i pro rozpočet má celé a řezané kazety po kusech`, () => {
    const t = tiled();
    for (const list of [ceilingQuantities(t.f.model, [t.s()]), sheetQuantities(t.f.model, [t.s()], 0)])
      expect(list.filter((q) => q.kind === 'tile')).toEqual([
        { kind: 'tile', mark: 'PO5', text: 'Minerální kazeta 600 × 600, celé', count: 84 },
        { kind: 'tile', mark: 'PO5', text: 'Minerální kazeta 600 × 600, řezané', count: 24 },
      ]);
  });

  it(`${P} / 5: pásnice T roštu šířky 24 kryjí spáry a nic mimo plochu`, () => {
    const t = tiled();
    const area = polygonsArea(teeStrips(t.grid(), 24, t.s().regions[0]?.polygons ?? []));
    // 11 svislých × 5 000 a 8 vodorovných × 7 200, křížení jen jednou.
    expect(area).toBeCloseTo(24 * (11 * 5000 + 8 * 7200) - 88 * 24 * 24, -2);
  });
});

describe(`${P}: svítidlo v kazetě`, () => {
  it(`${P} / 3: klik sedne na střed kazety, s Alt zůstane, liniové svítidlo kryje celé kazety`, () => {
    const t = tiled();
    const spot = (kind: 'spot' | 'vent', free = false) => {
      const p = fixtureSpot(t.f.model, t.f.storeyId, vec(1000, 1100), free, kind);
      return p && [Math.round(p.x), Math.round(p.y)];
    };
    // Řady odspodu: 400, pak po 600; bod 1 100 je ve druhé (1 000 až 1 600).
    expect(spot('spot')).toEqual([900, 1300]);
    expect(spot('spot', true)).toEqual([1000, 1100]);
    // Výustka 1 200 jde podél bližší levé stěny: na délku dvě celé kazety kolem spáry 1 000, na šířku střed.
    expect(spot('vent')).toEqual([900, 1000]);
  });

  it(`${P} / 3: dlouhý kus u stěny sedne na nejbližší místo, kam se vejde; nevejde-li se, zůstane`, () => {
    const g = tiled().grid();
    const at = (x: number, y: number, size: [number, number], along = vec(0, 1)) => {
      const p = tileSpot(g, vec(x, y), size, along);
      return p && [Math.round(p.x), Math.round(p.y)];
    };
    // Spáry řad 400, 1 000…: výustka 1 200 na spáře 400 by vedla 200 mm za stěnu.
    expect(at(900, 650, [1200, 100])).toEqual([900, 1000]);
    // Vodorovně 1 500 (spára) a 1 800 (střed kazety): první místo u stěny by přesahovalo.
    expect(at(800, 1300, [1500, 100], vec(1, 0))).toEqual([1200, 1300]);
    expect(at(200, 1300, [1800, 100], vec(1, 0))).toEqual([900, 1300]);
    expect(at(900, 650, [6000, 100])).toEqual([900, 650]);
  });

  it(`${P} / 1: velký kruhový podhled má rastr rovně, úsečky oblouku směr neurčují`, () => {
    const n = 120;
    const circle = Array.from({ length: n }, (_, i) => {
      const a = ((i + 0.5) * 2 * Math.PI) / n;
      return vec(8000 + 7000 * Math.cos(a), 8000 + 7000 * Math.sin(a));
    });
    expect(tiled({ points: circle }).grid().ex).toEqual({ x: 1, y: 0 });
  });

  it(`${P} / 3: na střed kazety jde i příkazem, dva kusy do jedné kazety nesednou`, () => {
    const t = tiled();
    const { storeyId } = t.f;
    const add = (x: number, y: number, tile = false) =>
      t.f.run('ceiling.addFixture', { storeyId, kind: 'spot', point: vec(x, y), tile })[0] as string;
    const at = (id: string) => {
      const p = fixtureOf(t.f.model, t.f.model.electroElements[id])?.at;
      return p && [Math.round(p.x), Math.round(p.y)];
    };
    const [a, b, c] = [add(1000, 1100, true), add(2000, 1100), add(2050, 1150)];
    expect(at(a)).toEqual([900, 1300]);
    t.f.run('ceiling.updateFixture', { fixtureIds: [a, b], tile: true });
    expect([at(a), at(b)]).toEqual([
      [900, 1300],
      [2100, 1300],
    ]);
    expect(() => t.f.run('ceiling.updateFixture', { fixtureIds: [b, c], tile: true })).toThrow('kazetě');
    expect(() => add(950, 1250, true)).toThrow('kazetě');
    const plain = flat();
    plain.add({ clearHeight: 2600 });
    const where = { storeyId: plain.f.storeyId, kind: 'spot', point: vec(1000, 1000), tile: true };
    expect(() => plain.f.run('ceiling.addFixture', where)).toThrow('kazetách');
  });

  it(`${P} / 3: dvě zařízení na sobě v jedné kazetě kontrola ohlásí, vedle sebe v jiných ne`, () => {
    const t = tiled();
    const add = (x: number, y: number, kind = 'spot') =>
      t.f.run('ceiling.addFixture', { storeyId: t.f.storeyId, kind, point: vec(x, y) });
    const texts = () =>
      ceilingIssues(t.f.model, t.s())
        .filter((i) => i.kind === 'fixture')
        .map((i) => i.message);
    add(900, 1300);
    add(1500, 1300);
    expect(texts()).toEqual([]);
    add(900, 1300, 'smoke');
    expect(texts()).toEqual([
      'Bodovka leží v kazetě přes jiné zařízení. Posuňte jedno do vedlejší kazety.',
      'Hlásič kouře leží v kazetě přes jiné zařízení. Posuňte jedno do vedlejší kazety.',
    ]);
    // Výustka přes dvě kazety zabírá i jejich středy.
    add(3600, 1300, 'vent');
    const of = { storeyId: t.f.storeyId, status: 'new', variant: { kind: 'main' } } as const;
    expect(tileTaken(t.f.model, of, vec(3300, 1300))?.type.name).toContain('ýustka');
    expect(tileTaken(t.f.model, of, vec(4500, 1300))).toBeNull();
  });

  it(`${P} / 3: výřez pro svítidlo z celé kazety řezanou nedělá`, () => {
    const t = tiled();
    t.f.run('ceiling.addFixture', { storeyId: t.f.storeyId, kind: 'spot', point: vec(900, 1300) });
    expect(t.counts()).toMatchObject({ whole: 84, cut: 24 });
  });
});

describe(`${P}: lamely`, () => {
  it(`${P} / 5: lamely 90 mm s mezerou 20 mm jsou samostatné desky`, () => {
    const t = tiled({ typeId: 'po7', points: box(1000, 1000, 3000, 2100) });
    const [board] = ceilingBoards(t.f.model, t.s());
    // Výška 1 100 = 10 modulů po 110; krajní lamely jdou až ke kraji.
    const sizes = (board?.polygons ?? []).map((p) => {
      const ys = p.outer.map((q) => q.y);
      return Math.round(Math.max(...ys) - Math.min(...ys));
    });
    expect(sizes.sort((a, b) => a - b)).toEqual([...Array<number>(8).fill(90), 100, 100]);
    expect(slats(t.grid(), t.s().plan)).toHaveLength(10);
  });
});
