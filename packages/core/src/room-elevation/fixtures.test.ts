// Výkres koupelny: předměty, vývody a jejich kóty v pohledu na stěnu (docs/navrh-zarizovaci-predmety.md kap. 3, 8 a 9,
// etapa Z3; akceptační list STAV-zarizovaci-predmety Z3, body 4 až 7).
import { describe, expect, it } from 'vitest';
import { must } from '../ai/scenario-helpers.ts';
import type { Primitive } from '../drawing/primitives.ts';
import { sequentialIds } from '../ids/index.ts';
import { buildSample, findSample } from '../samples/index.ts';
import { mockupBath } from '../fixture/test-bath.ts';
import { drawRoomElevation } from './draw.ts';
import { panelFixtures } from './fixtures.ts';
import { GLASS_FACE } from './look.ts';
import { viewPanels } from './viewports.ts';

const T = 'navrh-zarizovaci-predmety 8';

type Bath = ReturnType<typeof mockupBath>;
const create = (c: Bath, o: object = {}) =>
  must(c.ai.call<string[]>('roomElevation.create', { roomId: c.roomId, ...o })[0]);

const pointsOf = (p: Primitive) => (p.kind === 'text' ? [p.at] : p.kind === 'line' ? p.points : p.polygon);

/** Panel stěny a kresba výkresu. */
function drawn(c: Bath, id: string, wallId: string) {
  const m = c.ai.model();
  const e = must(m.roomElevations[id]);
  const room = must(m.rooms[c.roomId]);
  const panel = must(viewPanels(m, room, e).find((p) => p.wallId === wallId));
  const all = drawRoomElevation(m, id);
  const of = (itemId: string) =>
    all.primitives.filter(
      (p) =>
        p.source?.elementId === itemId &&
        pointsOf(p).every((q) => q.x > panel.dx - 1 && q.x < panel.dx + panel.box.u1 + 1),
    );
  const texts = all.primitives.flatMap((p) => (p.kind === 'text' ? [p] : []));
  /** Čísla řady kót: svisle v x, nebo vodorovně v y (± 3 mm na papíře), seřazená. */
  const chain = (kind: string) => {
    const f = must(panelFixtures(m, room, e, panel) ?? undefined);
    return kind === 'marks' ? f.marks.map(Math.round) : must(f.chains.find((x) => x.label === kind)).heights;
  };
  return { ...{ panel, all, of, texts, chain } };
}
const box = (ps: readonly Primitive[]) => {
  const pts = ps.flatMap(pointsOf);
  const [xs, ys] = [pts.map((p) => p.x), pts.map((p) => p.y)];
  return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)].map(Math.round);
};

describe(`${T}: výkres koupelny`, () => {
  it(`${T}: pohled ukáže předměty na svém místě a ve své výšce, sprchu i v pohledu na boční stěnu`, () => {
    const c = mockupBath();
    const id = create(c, { fixtures: 'items' });
    const a = drawn(c, id, c.top);
    expect(a.all.skipped).toEqual([]);
    const [x0, y0, x1, y1] = box(a.of(c.basin));
    expect([x0, x1].map((x) => Number(x) - a.panel.dx)).toEqual([1650, 2250]);
    expect([Number(y0) > 300, Number(y1) >= 850 && Number(y1) < 1100]).toEqual([true, true]);
    expect(a.of(c.wc).length).toBeGreaterThan(5);
    const b = drawn(c, id, c.left);
    // Při pohledu na levou stěnu je roh se sprchou vpravo.
    const [s0, , s1, top] = box(b.of(c.shower));
    expect([Number(s0) - b.panel.dx, Number(s1) - b.panel.dx]).toEqual([800, 2000]);
    expect(Number(top)).toBeGreaterThan(2050);
    expect(b.of(c.wc)).toEqual([]);
  });

  it(`${T}: řetězy – osy 900 | 1350 | 1950, výšky WC a umyvadla podle druhu, sprcha 1100 a 2050`, () => {
    const c = mockupBath();
    const id = create(c, { fixtures: 'outlets' });
    const a = drawn(c, id, c.top);
    expect(a.chain('marks')).toEqual([900, 1350, 1950]);
    expect(a.chain('WC')).toEqual([220, 400, 1000]);
    expect(a.chain('umyvadlo')).toEqual([530, 580, 850]);
    const words = a.texts.map((t) => t.text);
    for (const w of ['WC', 'umyvadlo', 'sprcha', '450', '600', '270', '3 000'])
      expect(words.map((x) => x.replace(/\s/g, ' '))).toContain(w);
    const b = drawn(c, id, c.left);
    expect(b.chain('marks')).toEqual([1400]);
    expect(b.chain('sprcha')).toEqual([1100, 2050]);
  });

  it(`${T}: ke každé výšce a ose vede odkazová čára od předmětu, název pohledu se sprchou to řekne`, () => {
    const c = mockupBath();
    const id = create(c, { fixtures: 'outlets' });
    const a = drawn(c, id, c.top);
    const leaders = a.all.primitives.flatMap((p) =>
      p.kind === 'line' && p.source?.role === 'odkazová čára' ? [p.points] : [],
    );
    /** Vodorovné čáry ve výšce `z`, které začínají nad stěnou panelu: jejich levý konec od kraje panelu. */
    const from = (z: number) =>
      leaders
        .filter((q) => q.every((v) => Math.abs(v.y - z) < 1))
        .map((q) => Math.min(...q.map((v) => v.x)) - a.panel.dx)
        .filter((x) => x > 0 && x < 3000);
    // Mezera čáry od předmětu je z nastavení kót; WC má osu 1 350 a umyvadlo 1 950.
    for (const [z, start] of [
      [220, 1350 + 160],
      [400, 1350 + 180],
      [580, 1950 + 160],
      [850, 1950 + 300],
    ] as const) {
      const x = Math.min(...from(z));
      expect(x).toBeGreaterThanOrEqual(start);
      expect(x).toBeLessThan(start + 100);
    }
    // Pod stěnou vede svislá čára od podlahy k řadě os.
    const down = leaders.filter((q) => q.every((v) => Math.abs(v.x - a.panel.dx - 1350) < 1));
    expect(Math.max(...down.flatMap((q) => q.map((v) => v.y)))).toBeGreaterThan(-100);
    const words = a.texts.map((t) => t.text);
    const marks = [c.top, c.left].map((w) => drawn(c, id, w).panel.mark);
    expect(words).toContain(`Pohled ${marks[0]}`);
    expect(words).toContain(`Pohled ${marks[1]} – sprcha`);
  });

  it(`${T}: sklo sprchy má průhlednou modrou plochu a obklad za ním zůstane vidět`, () => {
    const c = mockupBath();
    const tiles = { typeId: 'cov-tiling-300x600', top: 2100 };
    c.ai.call('covering.setZones', { roomId: c.roomId, zones: [tiles] });
    const id = create(c, { fixtures: 'items' });
    const b = drawn(c, id, c.left);
    const glass = b
      .of(c.shower)
      .flatMap((p) => (p.kind === 'fill' && p.color === GLASS_FACE.surfaceColor ? [p] : []));
    expect(glass.length).toBeGreaterThan(0);
    expect(new Set(glass.map((p) => p.transparency))).toEqual(new Set([92]));
    const [x0, y0, x1, y1] = box(glass).map(Number) as [number, number, number, number];
    // Sklo stojí 6 mm nad podlahou.
    expect([x1 - x0, y1]).toEqual([1200, 2000]);
    const inside = b.all.primitives.filter(
      (p) =>
        p.source?.role === 'spárořez' &&
        pointsOf(p).every((q) => q.x > x0 + 10 && q.x < x1 + 1 && q.y < y1 && q.y > y0),
    );
    expect(inside.length).toBeGreaterThan(2);
  });

  it(`${T}: vývody – teplá vlevo, studená vpravo, odpad v ose; volba items je nekreslí`, () => {
    const c = mockupBath();
    const id = create(c, { fixtures: 'outlets' });
    const marks = (role: string) => {
      const d = drawn(c, id, c.top);
      return d
        .of(c.basin)
        .filter((p) => p.source?.role === role && (p.kind === 'fill' || (p.kind === 'line' && p.closed)));
    };
    const x = (p: Primitive) => {
      const [x0, y0, x1, y1] = box([p]).map(Number) as [number, number, number, number];
      return [(x0 + x1) / 2 - drawn(c, id, c.top).panel.dx, (y0 + y1) / 2].map(Math.round);
    };
    const water = marks('vývod vody').filter((p) => p.kind === 'fill');
    expect(water.map(x)).toEqual([
      [1900, 580],
      [2000, 580],
    ]);
    const colors = water.map((p) => (p.kind === 'fill' ? p.color : ''));
    expect(new Set(colors).size).toBe(2);
    expect(marks('vývod odpadu').map(x)).toEqual([[1950, 530]]);
    expect(drawn(c, id, c.top).texts.some((t) => t.text.startsWith('Zelená odpad'))).toBe(true);
    c.ai.call('roomElevation.update', { roomElevationId: id, fixtures: 'items' });
    expect([marks('vývod vody'), marks('vývod odpadu')]).toEqual([[], []]);
    expect(drawn(c, id, c.top).of(c.basin).length).toBeGreaterThan(5);
  });

  it(`${T}: teplá je vlevo a studená vpravo na všech čtyřech stěnách, i u zrcadlené sprchy`, () => {
    const m = buildSample(must(findSample('koupelna-druhy')), sequentialIds());
    const e = must(Object.values(m.roomElevations)[0]);
    const room = must(m.rooms[e.roomId]);
    const walls = viewPanels(m, room, e).flatMap((p) => panelFixtures(m, room, e, p)?.items ?? []);
    const pairs = walls.flatMap(({ it: x, outlets: o }) => {
      const water = (o?.outlets ?? []).filter((w) => w.kind !== 'drain').sort((a, b) => a.shift - b.shift);
      return water.length > 1
        ? [`${m.itemTypes[x.typeId]?.mark}: ${water.map((w) => w.kind).join(' ')}`]
        : [];
    });
    expect(pairs.sort()).toEqual(
      ['BI1: hot cold', 'BI2: hot cold', 'S1: hot cold', 'U1: hot cold hot cold'].concat('UD1: hot cold'),
    );
  });

  it(`${T}: číslo krátkého úseku (530 → 580) stojí vedle značek kóty, dlouhé zůstanou u čáry`, () => {
    const c = mockupBath();
    const a = drawn(c, create(c, { fixtures: 'outlets' }), c.top);
    const at = (text: string) => a.texts.filter((t) => t.text === text).map((t) => t.at.x);
    const [short, long] = [at('50'), at('270')];
    expect([short.length, long.length]).toEqual([1, 1]);
    // Zvedne se o výšku čísla (aspoň 2,5 mm na papíře v měřítku 1:25), do vedlejšího řetězu nedosáhne.
    const step = Number(long[0]) - Number(short[0]);
    expect(step).toBeGreaterThanOrEqual(2.5 * 25);
    expect(step).toBeLessThan(5 * 25);
  });

  it(`${T}: změna výšky a rozteče u kusu posune vývod i kótu, tvar kusu nezmění`, () => {
    const c = mockupBath();
    const id = create(c, { fixtures: 'outlets' });
    const body = () =>
      drawn(c, id, c.top)
        .of(c.basin)
        .filter((p) => !p.source?.role?.startsWith('vývod'));
    const before = body();
    c.ai.call('item.update', { itemId: c.basin, params: { supply: 600, portGap: 150 } });
    expect(drawn(c, id, c.top).chain('umyvadlo')).toEqual([530, 600, 850]);
    expect(body()).toEqual(before);
  });

  it(`${T}: dosavadní výkres obkladu je bez předmětů, dokud je někdo nezapne`, () => {
    const c = mockupBath();
    const id = create(c);
    expect(c.ai.model().roomElevations[id]).not.toHaveProperty('fixtures');
    const before = drawRoomElevation(c.ai.model(), id);
    expect(before.primitives.some((p) => p.source?.elementId === c.wc)).toBe(false);
    c.ai.call('roomElevation.update', { roomElevationId: id, fixtures: 'outlets' });
    expect(drawn(c, id, c.top).of(c.wc).length).toBeGreaterThan(5);
    c.ai.call('roomElevation.update', { roomElevationId: id, fixtures: 'none' });
    expect(c.ai.model().roomElevations[id]).not.toHaveProperty('fixtures');
    expect(drawRoomElevation(c.ai.model(), id)).toEqual(before);
  });

  it(`${T}: řetězy výšek se vejdou před další pohled a předmět zakryje spáry za sebou`, () => {
    const c = mockupBath();
    const id = create(c, { fixtures: 'items' });
    const m = c.ai.model();
    const e = must(m.roomElevations[id]);
    const ps = viewPanels(m, must(m.rooms[c.roomId]), e).filter((p) => p.wallId);
    const i = ps.findIndex((p) => p.wallId === c.top);
    const [a, next] = [must(ps[i]), must(ps[i + 1])];
    expect(next.dx - (a.dx + a.box.u1)).toBeGreaterThanOrEqual((32 + 11) * e.scale);
    const face = drawn(c, id, c.top)
      .of(c.wc)
      .filter((p) => p.kind === 'fill');
    expect(face.length).toBeGreaterThan(0);
  });

  it(`${T}: spáry a hranice zóny za předmětem se nekreslí, vedle něj zůstanou`, () => {
    const c = mockupBath();
    c.ai.call('covering.setZones', {
      ...{
        roomId: c.roomId,
        zones: [
          { typeId: 'cov-tiling-300x600', top: 2100 },
          { typeId: 'cov-paint-white', top: null },
        ],
      },
    });
    const id = create(c, { fixtures: 'items' });
    const a = drawn(c, id, c.top);
    const joints = a.all.primitives.filter((p) => p.source?.role === 'spárořez').flatMap(pointsOf);
    /** Bod spáry uvnitř mísy WC (osa 1 350, výška 200 až 300). */
    const crosses = (x0: number, x1: number) => {
      const lines = a.all.primitives.filter((p) => p.source?.role === 'spárořez' && p.kind === 'line');
      return lines.some((p) => {
        const [q, r] = pointsOf(p) as [{ x: number; y: number }, { x: number; y: number }];
        const [lo, hi] = [Math.min(q.y, r.y), Math.max(q.y, r.y)];
        const x = q.x - a.panel.dx;
        return Math.abs(q.x - r.x) < 1 && x > x0 && x < x1 && lo < 250 && hi > 250;
      });
    };
    expect(joints.length).toBeGreaterThan(20);
    expect([crosses(1230, 1470), crosses(2300, 2900)]).toEqual([false, true]);
  });
});
