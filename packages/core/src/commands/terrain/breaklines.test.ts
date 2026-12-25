// Příkazy terénních hran (docs/navrh-teren.md kap. 7, T2). Kopec i výkres jsou vymyšlené.
import { describe, expect, it } from 'vitest';
import { sequentialIds } from '../../ids/index.ts';
import type { Model } from '../../model/types.ts';
import { buildSample, findSample } from '../../samples/index.ts';
import { terrainEdges, surveysOf } from '../../terrain/index.ts';
import { terrainRemoveSource } from './all.ts';
import { terrainAddBreakline, terrainRemoveBreaklines, terrainSetBreaklineHeights } from './breaklines.ts';

const ctx = { newId: sequentialIds() } as never;
const model = (key = 'teren-zamereni') => buildSample(findSample(key)!, sequentialIds());
const lines = (m: Model) => m.site!.terrain!.breaklines ?? [];
const line = { points: [{ x: -4000, y: -4000 }, { x: 12_000, y: -4000 }] }; // prettier-ignore
const add = (m: Model, more: object = {}) => terrainAddBreakline.run(m, { ...line, ...more }, ctx).model;

describe('navrh-teren T2: příkazy hran', () => {
  it('navrh-teren T2 4: zídka z jedné čáry, zapsaných výšek a výšky zídky', () => {
    const m = add(model(), { kind: 'wall', heights: [251.5, null], height: 0.8 });
    expect(terrainEdges(m.site!.terrain!)[0]).toMatchObject({ state: 'few' });
    const id = lines(m)[0]!.id;
    const done = terrainSetBreaklineHeights.run(m, { breaklineId: id, end: 251.1 }, ctx).model;
    const [e] = terrainEdges(done.site!.terrain!);
    expect(e!.state).toBe('ok');
    expect(e!.vertices.at(-1)).toMatchObject({ z: 251.1, from: 'manual', low: expect.closeTo(250.3, 6) as number }); // prettier-ignore
    expect(lines(terrainRemoveBreaklines.run(done, { ids: [id] }, ctx).model)).toEqual([]);
  });

  it('navrh-teren T2 2: volba konce výšku na něm zapsanou zruší, null vrátí nerozhodnuto', () => {
    const m = add(model(), { heights: [251.5, 251] });
    const breaklineId = lines(m)[0]!.id;
    const cut = terrainSetBreaklineHeights.run(m, { breaklineId, end: 'cut' }, ctx).model;
    expect(lines(cut)[0]).toMatchObject({ end: 'cut' });
    expect(lines(cut)[0]!.vertices[1]!.z).toBeUndefined();
    const back = terrainSetBreaklineHeights.run(cut, { breaklineId, end: null }, ctx).model;
    expect(lines(back)[0]!.end).toBeUndefined();
  });

  it('navrh-teren kap. 7: chybné zadání odmítne', () => {
    expect(() => add(model('teren'))).toThrow(/zaměření/);
    expect(() => add(model(), { heights: [251] })).toThrow(/stejně/);
    expect(() => add(model(), { heights: [2510, 251] })).toThrow(/50 a 1700/);
    const m = add(model());
    const breaklineId = lines(m)[0]!.id;
    expect(() => terrainSetBreaklineHeights.run(m, { breaklineId, heights: [{ vertex: 9, z: 251 }] }, ctx)).toThrow(/nemá/); // prettier-ignore
    expect(() => terrainSetBreaklineHeights.run(m, { breaklineId, lowSide: 'left', height: -1 }, ctx)).toThrow(/zídky/); // prettier-ignore
  });

  it('navrh-teren T2: s posledním zaměřením hrany zmizí', () => {
    const m = add(model(), { heights: [251.5, 251] });
    const sourceId = surveysOf(m.site!.terrain!)[0]!.id;
    expect(lines(terrainRemoveSource.run(m, { sourceId }, ctx).model)).toEqual([]);
  });
});
