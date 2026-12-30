// Doplněno podle schválných chyb (revize 30. 12. 2026): co u základů nehlídal žádný test.
import { describe, expect, it } from 'vitest';
import { sequentialIds } from '../ids/index.ts';
import { buildSample, findSample, type Sample } from '../samples/index.ts';
import { aiClient } from '../testing/ai-client.ts';
import { drawnFoundation } from '../testing/drawn-foundation.ts';
import { fixture } from '../testing/fixture.ts';
import { lowestBearingStorey, wallPlace } from './candidates.ts';
import { foldedDrawings } from './folded.ts';
import { foundation } from './foundation.ts';
import { isInnerStrip } from './groups.ts';
import { partLevels } from './levels.ts';
import { boxAt, Layout } from './plan-notes.ts';
import type { FootingPart, FootingType } from './types.ts';

const N = 'navrh-zaklady 3';
const open = (key: string) => aiClient(buildSample(findSample(key) as Sample, sequentialIds()));

describe(`${N}.2: výšky částí pasu`, () => {
  const part = (id: string, height: number | 'rest', module?: number) =>
    ({ id, height, ...(module && { module }) }) as unknown as FootingPart;
  const heights = (parts: FootingPart[], depth: number) => {
    const r = partLevels({ shape: 'strip', parts } as unknown as FootingType, 0, -depth);
    return { h: r.parts.map((p) => Math.round(p.z1 - p.z0)), rest: Math.round(r.rest) };
  };

  it.each([
    [
      'tvárnice po 250 nad betonem 500, hloubka 1000',
      [part('a', 'rest', 250), part('b', 500)],
      1000,
      [500, 500],
      0,
    ],
    [
      'hloubka 1100: 100 mm navíc dostane beton',
      [part('a', 'rest', 250), part('b', 500)],
      1100,
      [500, 600],
      100,
    ],
    ['zbytek dole dostane všechno', [part('a', 300), part('b', 'rest')], 1000, [300, 700], 0],
    ['bez zbytku dostane přebytek spodní část', [part('a', 300), part('b', 400)], 1000, [300, 700], 0],
    ['mělký výkop: pevná část dole se zkrátí', [part('a', 300), part('b', 500)], 600, [300, 300], 0],
  ] as const)(`${N}.2: %s`, (_, parts, depth, h, rest) => {
    expect(heights([...parts], depth)).toEqual({ h: [...h], rest });
  });
});

describe(`${N}.4: osamostatnění patky`, () => {
  it(`${N}.4: posunutá a zvětšená patka po osamostatnění zůstane na místě a drží svou šířku a výšku`, () => {
    const ai = open('zaklady-patky');
    const id = foundation(ai.model()).find((s) => s.pad)!.footing.id;
    const now = () => foundation(ai.model()).find((s) => s.footing.id === id)!;
    ai.call('selection.move', { footingIds: [id], vector: { x: 40, y: 25 } });
    ai.call('footing.update', { footingIds: [id], width: 650 });
    const before = now();
    ai.call('footing.update', { footingIds: [id], followWall: false });
    expect(now().footing.place).toMatchObject({ on: 'point', at: before.pad!.at });
    expect(now().footing.manual).toMatchObject({ width: 650 });
    expect(now().pad).toEqual(before.pad);
    expect(now().range).toMatchObject({ top: before.range.top, bottom: before.range.bottom });
  });
});

describe(`${N}.1: nosné stěny`, () => {
  it(`${N}.1: bouraná a variantní stěna se do rozhodnutí o poloze a podlaží nepočítá`, () => {
    const ai = open('zaklady-dum');
    const inner = Object.values(ai.model().elements).find(
      (e) => e.category === 'wall' && wallPlace(ai.model(), e) === 'střední',
    );
    if (inner?.category !== 'wall') throw new Error('střední stěna chybí');
    const m = ai.model();
    const others = Object.fromEntries(
      Object.values(m.elements).map((e) => [
        e.id,
        e.category === 'wall' && e.id !== inner.id ? { ...e, status: 'demolished' as const } : e,
      ]),
    );
    const alone = { ...m, elements: others };
    expect(wallPlace(alone, inner)).not.toBe('střední');
    const none = { ...inner, status: 'demolished' as const };
    expect(lowestBearingStorey(alone)).toBe(inner.storeyId);
    expect(lowestBearingStorey({ ...alone, elements: { ...others, [inner.id]: none } })).toBeNull();
  });

  it(`${N}.10: vnitřní pas je jen pas pod střední stěnou, ne patka ani obvodový pas`, () => {
    const h = drawnFoundation();
    h.pergola();
    const inner = foundation(h.model).filter((s) => isInnerStrip(h.model, s));
    expect(inner.length).toBeGreaterThan(0);
    expect(inner.every((s) => !s.pad && s.wall && wallPlace(h.model, s.wall) === 'střední')).toBe(true);
    expect(inner.length).toBeLessThan(foundation(h.model).filter((s) => s.wall).length);
  });
});

describe(`${N}.10: sklopený řez a výškové rámečky`, () => {
  /** Vnější obrys sklopeného řezu pasu po čáře, řez uprostřed. */
  const foldedAt = (end: { x: number; y: number }, at: number) => {
    const f = fixture();
    const [typeId = ''] = f.run('footingType.create', { from: 'strip-400', name: 'Zkouška' });
    f.run('footingType.update', { typeId, endExtension: 0 });
    const [id = ''] = f.run('footing.create', {
      ...{ storeyId: f.storeyId, typeId, bottom: -900, top: { at: 'level', offset: -300 } },
      path: { kind: 'line', start: { x: 0, y: 0 }, end },
    });
    f.run('footing.addFoldedSection', { footingId: id, at });
    const [d] = foldedDrawings(f.model, foundation(f.model)[0]!);
    return { x: d!.box.map((p) => p.x), y: d!.box.map((p) => p.y) };
  };

  it(`${N}.10: řez se sklápí doprava, u svislého pasu nahoru; u konce pasu na druhou stranu`, () => {
    const across = foldedAt({ x: 5000, y: 0 }, 2500);
    expect([Math.min(...across.x), Math.max(...across.x)].map(Math.round)).toEqual([2500, 3100]);
    const up = foldedAt({ x: 0, y: 5000 }, 2500);
    expect([Math.min(...up.y), Math.max(...up.y)].map(Math.round)).toEqual([2500, 3100]);
    const down = foldedAt({ x: 0, y: -5000 }, 2500);
    expect([Math.min(...down.y), Math.max(...down.y)].map(Math.round)).toEqual([-2500, -1900]);
    const end = foldedAt({ x: 5000, y: 0 }, 4800);
    expect([Math.min(...end.x), Math.max(...end.x)].map(Math.round)).toEqual([4200, 4800]);
  });

  it(`${N}.10: výškové rámečky leží vedle pasů, nepřekrývají je ani sebe navzájem`, () => {
    expect(boxAt({ x: 10, y: 20 }, { w: 4, h: 3 })).toEqual([
      { x: 6, y: 17 },
      { x: 14, y: 17 },
      { x: 14, y: 23 },
      { x: 6, y: 23 },
    ]);
    const layout = new Layout([]);
    const spots = [0, 5, 20].map((x) => ({ at: { x, y: 0 }, from: { x, y: 0 } }));
    const size = { w: 4, h: 3 };
    expect([1, 2, 3].map(() => layout.place(spots, size)?.at.x)).toEqual([0, 20, 0]);
  });
});
