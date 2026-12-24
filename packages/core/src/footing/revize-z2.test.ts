// Kontrola rozdílu etapy Z2 (docs/STAV-zaklady.md): patky a pasy čarou při zrcadlení, náhradě typu, přichytávání,
// ve variantě a s podkladní vrstvou.
import { describe, expect, it } from 'vitest';
import type { Vec2 } from '../geometry/index.ts';
import { sequentialIds } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { buildSample, findSample, type Sample } from '../samples/index.ts';
import { footingSnapOutlines, snapPoint } from '../snap/index.ts';
import { aiClient } from '../testing/ai-client.ts';
import { foundation, solvedFooting } from './index.ts';

const N = 'navrh-zaklady Z2 revize';
const open = (key: string) => aiClient(buildSample(findSample(key) as Sample, sequentialIds()));
const pads = (m: Model) => foundation(m).filter((s) => s.pad);
const typeOf = (m: Model, shape: string) => Object.values(m.footingTypes).find((t) => t.shape === shape)!;
const corners = (m: Model, id: string) =>
  solvedFooting(m, id)!
    .bodies[0]!.shape[0]!.outer.map((p) => [Math.round(p.x), Math.round(p.y)].join(' '))
    .sort();

describe(N, () => {
  it(`${N}: Založit pod stěnami i náhrada mazaného typu odmítnou typ patky`, () => {
    const house = open('zaklady-dum');
    expect(house.raw('foundation.createUnderWalls', { typeId: 'pad-500' }).error?.message).toMatch(
      /typ pasu/,
    );
    const ai = open('zaklady-patky');
    const [pad, strip] = [typeOf(ai.model(), 'pad'), typeOf(ai.model(), 'strip')];
    const swap = (typeId: string, replacementId: string) =>
      ai.raw('footingType.delete', { typeId, replacementId }).error?.message;
    expect(swap(pad.id, strip.id)).toMatch(/stejného druhu/);
    expect(swap(strip.id, pad.id)).toMatch(/stejného druhu/);
  });

  it.each([0, 30, 90, 200])(`${N}: zrcadlo sloupku natočeného o %i° zrcadlí i odsazenou patku`, (deg) => {
    for (const [p, copy, both] of [
      [{ x: 1, y: 0 }, false, true],
      [{ x: 0.6, y: 0.8 }, true, true],
      [{ x: 0, y: 1 }, false, false],
    ] as [Vec2, boolean, boolean][]) {
      const ai = open('zaklady-patky');
      const s = pads(ai.model())[0]!;
      const [id, beamIds] = [s.footing.id, [s.post!.id]];
      if (deg) ai.call('selection.transform', { beamIds, rotate: { center: s.pad!.at, angleDeg: deg } });
      ai.call('footing.update', { footingIds: [id], offset: 90, offsetY: 200, angle: 20 });
      ai.call('footing.resize', { footingId: id, length: 700, own: true });
      const c = { x: 1000, y: 0 };
      const mirror = { a: c, b: { x: c.x + 1000 * p.x, y: c.y + 1000 * p.y } };
      const image = solvedFooting(ai.model(), id)!.bodies[0]!.shape[0]!.outer.map((q) => {
        const along = (q.x - c.x) * p.x + (q.y - c.y) * p.y;
        return [2 * (c.x + along * p.x) - q.x, 2 * (c.y + along * p.y) - q.y].map(Math.round).join(' ');
      });
      const known = new Set(Object.keys(ai.model().footings));
      ai.call('selection.transform', {
        beamIds,
        ...(both && { footingIds: [id] }),
        mirror,
        ...(copy && { copy }),
      });
      const now = copy ? Object.keys(ai.model().footings).find((x) => !known.has(x))! : id;
      const got = corners(ai.model(), now).map((t) => t.split(' ').map(Number));
      image.sort().forEach((t) => {
        const [x, y] = t.split(' ').map(Number) as [number, number];
        expect(got.some(([a, b]) => Math.abs(a! - x) < 2 && Math.abs(b! - y) < 2)).toBe(true);
      });
    }
  });

  it(`${N}: vlastní rozměr patky zvětší i podkladní vrstvu pod ní, přesah zůstane`, () => {
    const ai = open('zaklady-patky');
    const [s] = pads(ai.model());
    const [main] = s!.type.parts;
    const { id: _id, ...rest } = main!;
    ai.call('footingType.update', {
      typeId: s!.type.id,
      parts: [main, { ...rest, name: 'Podkladní vrstva', height: 100, width: { fixed: 700 } }],
    });
    ai.call('footing.resize', { footingId: s!.footing.id, width: 900, length: 800, own: true });
    const sizes = Object.values(solvedFooting(ai.model(), s!.footing.id)!.pad!.sizes);
    expect(sizes.map((x) => [x.width, x.length])).toEqual([
      [900, 800],
      [1100, 1000],
    ]);
  });

  it(`${N}: konec a osa pasu kresleného čarou jdou přichytit, roh se spojí`, () => {
    const ai = open('zaklady-patky');
    const storeyId = Object.values(ai.model().footings)[0]!.storeyId;
    const snap = (raw: Vec2) => {
      const outlines = footingSnapOutlines(ai.model(), storeyId);
      return snapPoint(ai.model(), storeyId, raw, { tolerance: 60, outlines, drafts: [] });
    };
    // Zídka ukázky končí v bodě −600, −4200.
    expect(snap({ x: -570, y: -4230 })).toMatchObject({
      point: { x: -600, y: -4200 },
      snap: { label: 'konec osy' },
    });
    expect(snap({ x: -2000, y: -4225 }).snap?.label).toBe('osa pasu');
    const start = snap({ x: -570, y: -4230 }).point;
    const [id = ''] = ai.call<string[]>('footing.create', {
      ...{ storeyId, typeId: 'strip-400', path: { kind: 'line', start, end: { x: -600, y: -7000 } } },
    });
    expect(solvedFooting(ai.model(), id)!.ends.start).toBe('joined');
  });

  it(`${N}: pas z varianty nebo nový u bouraného se s cizím pasem nespojí`, () => {
    const ai = open('zaklady-patky');
    const storeyId = Object.values(ai.model().footings)[0]!.storeyId;
    const make = (y: number) =>
      ai.call<string[]>('footing.create', {
        ...{ storeyId, typeId: 'strip-400' },
        path: { kind: 'line', start: { x: 0, y: -8000 }, end: { x: y ? 0 : 3000, y: y || -8000 } },
      })[0]!;
    const [a, b] = [make(0), make(-11000)];
    const end = (m: Model) => solvedFooting(m, a)!.ends.start;
    expect(end(ai.model())).toBe('joined');
    const other = (patch: object): Model => {
      const m = ai.model();
      return { ...m, footings: { ...m.footings, [b]: { ...m.footings[b]!, ...patch } } };
    };
    expect(end(other({ status: 'demolished' }))).toBe('free');
    expect(end(other({ variant: { kind: 'variant', setId: 'S', variantId: 'V' } }))).toBe('free');
  });
});
