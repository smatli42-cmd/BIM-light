// Nábytek proti vlastnímu výpočtu (docs/revize/2026-12-29-zastarale-vysledky.md část 2): krátká verze pro CI.
import { beforeAll, describe, expect, it } from 'vitest';
import {
  allWalls,
  buildSample,
  cabinetSolids,
  createCoreRegistry,
  Editor,
  findSample,
  sequentialIds,
  type Model,
} from '@bim-light/core';
import { loadTestKernel } from '../../../core/src/testing/solid-kernel.ts';
import { bodiesVolume, furnitureProblems, listing } from './furniture.ts';

const N = 'základ 1: nábytek proti vlastnímu výpočtu';

beforeAll(async () => {
  await loadTestKernel();
});

const sample = (key: string): Model => {
  const s = findSample(key);
  if (!s) throw new Error(`chybí ukázka ${key}`);
  return buildSample(s, sequentialIds());
};

/** Celý model posunutý, otočený nebo zrcadlený jedním příkazem. */
function turned(m: Model, name: string, how: object): Model {
  const e = new Editor(m, { registry: createCoreRegistry(), newId: sequentialIds(7) });
  const r = e.execute(name, {
    cabinetIds: Object.keys(m.cabinets),
    worktopIds: Object.keys(m.worktops),
    itemIds: Object.keys(m.items),
    wallIds: allWalls(m).map((w) => w.id),
    ...how,
  });
  if (!r.ok) throw r.error;
  return e.model;
}

const MOVES = [
  ['posun', 'selection.move', { vector: { x: 1000, y: 500 } }],
  ['otočení', 'selection.transform', { rotate: { center: { x: 0, y: 0 }, angleDeg: 90 } }],
  ['zrcadlo', 'selection.transform', { mirror: { a: { x: 0, y: 0 }, b: { x: 700, y: 1000 } } }],
] as const;

describe(N, () => {
  // spolecne-dily a nozky-2 = sestavy do L a ostrůvek, uchytky = kování čel, pult-2v = deska s obloukem.
  it.each(['spolecne-dily', 'nozky-2', 'uchytky', 'pult-2v', 'kuchyn'])(
    `${N}: ukázka %s – dílce, výpis, výkaz a 3D souhlasí; posun, otočení a zrcadlo je nezmění`,
    (key) => {
      const m = sample(key);
      expect(furnitureProblems(m)).toEqual([]);
      for (const [what, name, how] of MOVES) {
        const n = turned(m, name, how);
        for (const c of Object.values(m.cabinets)) {
          const next = n.cabinets[c.id];
          if (!next) throw new Error(`${what}: kus ${c.mark} zmizel`);
          expect(listing(n, next), `${what} ${c.mark}`).toEqual(listing(m, c));
          const [was, now] = [bodiesVolume(cabinetSolids(m, c)), bodiesVolume(cabinetSolids(n, next))];
          expect(Math.abs(now - was), `${what} ${c.mark} objem`).toBeLessThan(50 + was * 1e-4);
        }
      }
    },
  );
});
