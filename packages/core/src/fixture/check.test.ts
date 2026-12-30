// Kontrola zařizovacích předmětů (docs/navrh-zarizovaci-predmety.md kap. 6 a 8): upozorní, nikdy nebrání; meze jdou
// změnit a ukázky nedostanou planá hlášení.
import { describe, expect, it } from 'vitest';
import { must, start } from '../ai/scenario-helpers.ts';
import type { CheckIssue } from '../check/walls.ts';
import { sequentialIds } from '../ids/index.ts';
import { buildSample, findSample } from '../samples/index.ts';
import { FIXTURE_CHECKS, fixtureIssues, fixtureState } from './check.ts';

const T = 'navrh-zarizovaci-predmety 6';
const p = (x: number, y: number) => ({ x, y });

/** Koupelna 3 000 × `depth` se dveřmi ve spodní stěně 300 od levého rohu. */
function bath(depth = 2000, door = true) {
  const c = start();
  const [left, top, right, bottom] = c.ai.call<string[]>('wall.chain', {
    ...{ storeyId: c.storeyId, typeId: c.typeId, closed: true },
    points: [p(0, 0), p(0, depth), p(3000, depth), p(3000, 0)],
  });
  if (door) c.ai.call('window.place', { wallId: bottom, template: 'dvere-1k', center: p(650, 0) });
  const place = (o: object) => must(c.ai.call<string[]>('item.place', o)[0]);
  const along = (template: string, wall: string | undefined, from: string, axis: number) =>
    place({ template, along: { wall: must(wall), from, axis } });
  const issues = (o: object = {}) =>
    c.ai
      .call<CheckIssue[]>('model.check', o)
      .filter((i) => (FIXTURE_CHECKS as readonly string[]).includes(i.kind));
  const kinds = (o: object = {}) => issues(o).map((i) => i.kind);
  return { ...c, left, top, right, bottom, place, along, issues, kinds };
}

describe(`${T}: kontrola`, () => {
  it(`${T}: správně postavené WC a umyvadlo jsou bez nálezu`, () => {
    const c = bath();
    const wc = c.along('wcWall', c.top, 'left', 450);
    c.along('washbasin', c.top, wc, 600);
    expect(c.issues()).toEqual([]);
    const state = fixtureState(c.ai.model(), must(c.ai.model().items[wc]));
    expect(state.front).toEqual({ free: expect.closeTo(1470, 3) as number, need: 500 });
  });

  it(`${T}: osa blíž než 450 od boční stěny`, () => {
    const c = bath();
    const wc = c.along('wcWall', c.top, 'left', 400);
    expect(c.issues()).toMatchObject([{ kind: 'fixtureAxis', wallIds: [wc, c.left] }]);
    expect(c.issues()[0]?.message).toMatch(/osu 400 mm od boční stěny, stačí 450\./);
    expect(c.kinds({ fixtureLimits: { axis: 400 } })).toEqual([]);
  });

  it(`${T}: předmět zasahuje do boční stěny – vloží se, kontrola to řekne`, () => {
    const c = bath();
    c.along('wcWall', c.top, 'left', 100);
    expect(c.kinds()).toContain('fixtureWall');
  });

  it(`${T}: předmět v průchodu dveří a v dráze křídla`, () => {
    const c = bath();
    c.along('wcWall', c.bottom, 'right', 700);
    expect(c.issues().filter((i) => i.kind === 'fixtureDoor')[0]?.message).toMatch(/průchodu dveří/);
    const d = bath();
    // Křídlo 700 se otevře do místnosti; umyvadlo na levé stěně mu stojí v dráze.
    d.along('washbasin', d.left, 'left', 500);
    const inside = d.issues().filter((i) => i.kind === 'fixtureDoor');
    const out = bath();
    out.ai.call('opening.flipFill', { openingIds: Object.keys(out.ai.model().openings) });
    out.along('washbasin', out.left, 'left', 500);
    const outside = out.issues().filter((i) => i.kind === 'fixtureDoor');
    // Právě jeden směr otevírání předmětu vadí.
    expect(inside.length + outside.length).toBe(1);
    expect([...inside, ...outside][0]?.message).toMatch(/brání otevření dveří/);
  });

  it(`${T}: dva předměty přes sebe jsou jeden nález`, () => {
    const c = bath();
    const wc = c.along('wcWall', c.top, 'left', 1000);
    c.along('washbasin', c.top, 'left', 1200);
    const clash = c.issues().filter((i) => i.kind === 'fixtureClash');
    expect(clash.length).toBe(1);
    expect(clash[0]?.wallIds).toContain(wc);
    // Hláška jmenuje oba kusy a ukazuje do jejich překryvu (osy 1000 a 1200 od levé stěny, u horní stěny).
    const m = c.ai.model();
    for (const id of must(clash[0]).wallIds) {
      const t = must(m.itemTypes[must(m.items[id]).typeId]);
      expect(clash[0]?.message).toContain(must(m.items[id]).mark || t.mark || t.name);
    }
    const at = must(clash[0]).at;
    expect(at.x).toBeGreaterThan(900);
    expect(at.x).toBeLessThan(1300);
    expect(at.y).toBeGreaterThan(1300);
    expect(at.y).toBeLessThan(2000);
  });

  it(`${T}: před vanou stačí volné místo na vstup, kus u jejího konce nevadí`, () => {
    const c = bath(2500, false);
    c.along('bathtub', c.top, 'left', 850);
    c.along('wcWall', c.left, 'left', 500);
    expect(c.kinds()).not.toContain('fixtureFront');
  });

  it(`${T}: málo místa vpředu podle druhu, mez jde změnit`, () => {
    const c = bath(1000, false);
    c.along('wcWall', c.top, 'left', 700);
    c.along('washbasin', c.top, 'right', 700);
    expect(c.kinds()).toEqual(['fixtureFront', 'fixtureFront']);
    expect(c.issues()[0]?.message).toMatch(/vpředu volno 470 mm, stačí 500\./);
    expect(c.kinds({ fixtureLimits: { wc: 450, basin: 500 } })).toEqual([]);
  });
});

describe(`${T}: co je překážka před předmětem`, () => {
  /** Volno před WC bez skříňky a se skříňkou nad podlahou `bottom`–`bottom + height` kousek před ním. */
  const free = (bottom: number, height: number) => {
    const c = bath(3000, false);
    const wc = c.along('wcWall', c.top, 'left', 1500);
    const now = () => fixtureState(c.ai.model(), must(c.ai.model().items[wc])).front?.free ?? 0;
    const clear = now();
    const at = { storeyId: c.storeyId, point: p(1000, 1000), elevation: bottom };
    c.ai.call('cabinet.create', { ...at, width: 1000, depth: 600, height, back: false });
    return { clear, now: now() };
  };

  it.each([
    ['stupínek do 50 mm nad podlahou', -50, 100, false],
    ['skříňka na podlaze', 0, 400, true],
    ['skříňka ve výšce hlavy', 1500, 600, true],
    ['skříňka nad hlavou', 1900, 600, false],
  ])(`${T}: %s`, (_name, bottom, height, blocks) => {
    const { clear, now } = free(bottom, height);
    expect(clear).toBeGreaterThan(2000);
    expect(now < clear - 500).toBe(blocks);
    if (!blocks) expect(now).toBe(clear);
  });
});

describe(`${T}: ukázky bez planých hlášení (všechny ukázky hlídá samples.test.ts)`, () => {
  it.each(['dum', 'koupelna', 'zarizovaci-predmety', 'docasne-koty'])(`${T}: %s`, (key) => {
    const m = buildSample(must(findSample(key)), sequentialIds());
    expect(fixtureIssues(m).map((i) => i.message)).toEqual([]);
  });
});
