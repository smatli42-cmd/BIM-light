// Typy základů v Editoru typů (docs/maketa-zaklady.md E1–E3; docs/maketa-editor-typu-ostatni.md, část 1).
import { describe, expect, it } from 'vitest';
import { sequentialIds } from '../../ids/index.ts';
import { solvedFooting } from '../../footing/foundation.ts';
import { buildSample, findSample, type Sample } from '../../samples/index.ts';
import { aiClient } from '../../testing/ai-client.ts';

const N = 'maketa-zaklady E1–E3';

function house() {
  const ai = aiClient(buildSample(findSample('zaklady') as Sample, sequentialIds()));
  const typeId = Object.keys(ai.model().footingTypes)[0]!;
  const ids = Object.keys(ai.model().footings);
  const solved = (i: number) => solvedFooting(ai.model(), ids[i]!)!;
  return { ai, typeId, ids, solved };
}

describe(N, () => {
  it(`${N}: změna šířky v typu se projeví na všech pěti pasech`, () => {
    const { ai, typeId, ids, solved } = house();
    const t = ai.model().footingTypes[typeId]!;
    const width = { from: 'host', left: 200, right: 200, min: 500 };
    ai.call('footingType.update', { typeId, parts: [t.parts[0], { ...t.parts[1], width }] });
    expect(ids.map((_, i) => solved(i).widths[t.parts[1]!.id])).toEqual([700, 700, 700, 700, 700]);
  });

  it(`${N}: horní líc typu převezmou pasy, které se ho drží; vlastní výška kusu zůstane`, () => {
    const { ai, typeId, ids } = house();
    ai.call('footing.update', { footingIds: [ids[0]], top: { at: 'level', offset: -400 } });
    ai.call('footingType.update', { typeId, top: 'host' });
    const f = ai.model().footings;
    expect(f[ids[1]!]?.top).toEqual({ at: 'host', offset: 0 });
    expect(f[ids[0]!]?.manual?.top).toEqual({ at: 'level', offset: -400 });
    ai.call('footing.delete', { footingIds: [ids[1]] });
    const wallId = ai.call<{ walls: { wallId: string }[] }>('foundation.unsupported').walls[0]!.wallId;
    const [id = ''] = ai.call<string[]>('footing.create', { wallId, typeId });
    expect(ai.model().footings[id]?.top.at).toBe('host');
  });

  it(`${N}: kopie jen pro vybrané kusy; kus jiného typu se odmítne`, () => {
    const { ai, typeId, ids } = house();
    const [copy = ''] = ai.call<string[]>('footingType.duplicate', { typeId, footingIds: [ids[0]] });
    expect(ai.model().footingTypes[copy]).toMatchObject({ mark: 'Z2', name: 'Pas 600 s bedněním (kopie)' });
    expect(Object.values(ai.model().footings).filter((f) => f.typeId === copy)).toHaveLength(1);
    expect(ai.raw('footingType.duplicate', { typeId, footingIds: [ids[0]] }).error?.message).toMatch(
      /není typu/,
    );
  });

  it(`${N}: vyčištění smaže jen nepoužité typy`, () => {
    const { ai, typeId } = house();
    ai.call('footingType.duplicate', { typeId });
    ai.call('footingType.purgeUnused');
    expect(Object.keys(ai.model().footingTypes)).toEqual([typeId]);
    expect(ai.raw('footingType.purgeUnused', {}).error?.message).toMatch(/Žádný nepoužitý/);
  });
});

describe('maketa-zaklady E4: typ patky', () => {
  it('maketa-zaklady E4: šířka a délka patky jdou změnit příkazem typu; pas délku nemá', () => {
    const ai = aiClient(buildSample(findSample('zaklady-patky') as Sample, sequentialIds()));
    const types = Object.values(ai.model().footingTypes);
    const pad = types.find((t) => t.shape === 'pad')!;
    const strip = types.find((t) => t.shape !== 'pad')!;
    const sized = (t: typeof pad, extra: object) => ({
      typeId: t.id,
      parts: t.parts.map((p) => ({ ...p, ...extra })),
    });
    ai.call('footingType.update', sized(pad, { width: { fixed: 600 }, length: 700 }));
    const of = Object.values(ai.model().footings).filter((f) => f.typeId === pad.id);
    expect(of.length).toBeGreaterThan(1);
    for (const f of of)
      expect(Object.values(solvedFooting(ai.model(), f.id)!.pad!.sizes)[0]).toMatchObject({
        width: 600,
        length: 700,
      });
    expect(ai.raw('footingType.update', sized(strip, { length: 700 })).error?.message).toMatch(/délku nemá/);
    const host = { from: 'host', left: 100, right: 100, min: 500 };
    expect(ai.raw('footingType.update', sized(pad, { width: host })).error?.message).toMatch(/pevnou šířku/);
  });
});
