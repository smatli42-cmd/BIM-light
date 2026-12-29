// Stavba souboru IFC (docs/revize/2026-12-29-vystupy.md část 2): krátká verze pro CI, všechny ukázky pouští
// `node tools/kontrola-vystupu.mjs`.
import { beforeAll, describe, expect, it } from 'vitest';
import {
  allWalls,
  buildSample,
  createCoreRegistry,
  createGlobalId,
  Editor,
  findSample,
  openingLevels,
  openingsOf,
  sequentialIds,
  wallHeight,
  wallQuantities,
  type Wall,
} from '@bim-light/core';
import { exportIfcReport } from '../index.ts';
import { ifcReader } from '../testing.ts';
import { structureProblems } from './structure.ts';
import type { Reader } from './volumes.ts';

let read: Reader;
beforeAll(async () => {
  read = await ifcReader();
});

describe('základy 1: stavba souboru IFC', () => {
  // strechy-s3 = místnosti v podkroví, schodiste-tenke-cary = podesta nulové hloubky, atika = oplechování.
  it.each(['strechy-s3', 'schodiste-tenke-cary', 'atika', 'mistnosti'])(
    'základy 1: ukázka %s – jeden rodič, typ a materiál, tělesa s objemem, Qto = těleso',
    (key) => {
      const s = findSample(key);
      if (!s) throw new Error(`chybí ukázka ${key}`);
      const m = buildSample(s, sequentialIds());
      const out = exportIfcReport(m);
      expect(out.skipped).toEqual([]);
      expect(structureProblems(m, out.text, read)).toEqual([]);
    },
  );

  it('základy 19: okno a otvor ve stěně na skladbě podlahy leží v IFC ve výšce z modelu (V-15)', () => {
    const m = buildSample(findSample('schodiste-navrh')!, sequentialIds());
    const { text } = exportIfcReport(m);
    const lifted = allWalls(m).flatMap((w) =>
      openingsOf(m, w.id).filter(
        (o) => Math.abs(openingLevels(m, o, w).bottom - wallHeight(m, w).bottom - o.sill) > 1,
      ),
    );
    expect(lifted.length).toBeGreaterThan(0);
    expect(structureProblems(m, text, read)).toEqual([]);
  });

  it('základy 1: stěna celá nad střechou má v IFC jen osu, ne prázdné těleso (V-13)', () => {
    const m = buildSample(findSample('strop-strecha')!, sequentialIds());
    const roof = Object.values(m.elements).find((e) => e.category === 'roof')!;
    const e = new Editor(m, { registry: createCoreRegistry(), newId: () => createGlobalId() });
    const box = { a: { x: 0, y: 0 }, b: { x: 8000, y: 6000 } };
    const typeId = Object.values(m.wallTypes)[0]!.id;
    const made = e.execute('wall.rectangle', { storeyId: roof.storeyId, typeId, ...box });
    if (!made.ok) throw new Error('obdélník stěn nevznikl');
    const wallIds = made.created.filter((id) => e.model.elements[id]?.category === 'wall');
    expect(e.execute('wall.attachRoof', { wallIds, roofId: roof.id }).ok).toBe(true);
    expect(wallIds.some((id) => wallQuantities(e.model, e.model.elements[id] as Wall, 0).volume === 0)).toBe(
      true,
    );
    const { text } = exportIfcReport(e.model);
    expect(text).not.toMatch(/IFCSHAPEREPRESENTATION\([^)]*\(\)\)/);
    expect(structureProblems(e.model, text, read)).toEqual([]);
  });
});
