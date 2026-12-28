// Fronta 20-1, 27-2: ořez stěn střechou, plochy povrchů a spárořez se po změně výkresu nepočítají znovu.
import { describe, expect, it } from 'vitest';
import { sequentialIds } from '../ids/index.ts';
import { NOT_BUILT, ROOM_PARTS } from '../memo/model-parts.ts';
import type { Model } from '../model/types.ts';
import { allRoofs } from '../roof/queries.ts';
import { buildSample, findSample } from '../samples/index.ts';
import { trackModel } from '../solids-3d/scene-track.ts';
import { allWalls } from '../wall/queries.ts';
import { wallRoofTopRange } from '../wall-roof/attach.ts';
import { roofTopside, roofUnderside } from '../wall-roof/underside.ts';
import { roomSurfaces } from './surfaces.ts';
import { roomTiling } from './tiles.ts';

const sample = (key: string) => buildSample(findSample(key)!, sequentialIds());

/** Co závisí jen na stavbě: líc střechy a vršek stěn pod ní. */
const roofed = (m: Model) => [
  ...allRoofs(m).flatMap((r) => [roofUnderside(m, r), roofTopside(m, r)]),
  ...allWalls(m).map((w) => wallRoofTopRange(m, w, 0, 3000)),
];
/** Co závisí i na místnostech a úpravách: plochy povrchů a spárořez. */
const finished = (m: Model) => Object.values(m.rooms).flatMap((r) => [roomSurfaces(m, r), roomTiling(m, r)]);
const results = (m: Model) => [...roofed(m), ...finished(m)];
/** Týž model s vyměněnými částmi `parts` (nové objekty, stejný obsah). */
const renewed = (m: Model, parts: readonly (keyof Model)[]): Model => ({
  ...m,
  ...Object.fromEntries(parts.flatMap((k) => (m[k] ? [[k, JSON.parse(JSON.stringify(m[k]))]] : []))),
});
const readsOf = (m: Model, run: (m: Model) => unknown) => {
  const { model, reads } = trackModel(m);
  run(model);
  return new Set([...reads.keys()].map((k) => k.split('/')[0]));
};

describe('fronta 20-1, 27-2: ořez střechou, plochy povrchů a spárořez podle stavby', () => {
  const keys = ['strechy-s3', 'koupelna', 'deleni-sikme', 'vikyr'];

  it.each(keys)('fronta 20-1, 27-2: změna výkresu výsledky nechá, změna prvků je zahodí (%s)', (key) => {
    const m = sample(key);
    const before = results(m);
    expect(before.length).toBeGreaterThan(1);
    const after = results(renewed(m, NOT_BUILT));
    expect(after.map((x, i) => x === before[i])).not.toContain(false);
    const moved = results(renewed(m, ['elements']));
    expect(before.filter((x, i) => Array.isArray(x) && x === moved[i])).toEqual([]);
    expect(moved).toEqual(before);
    // Místnosti a úpravy: plochy se spočítají znovu, ořez střechou zůstane.
    const rooms = renewed(m, ['rooms']);
    expect(roofed(rooms).map((x, i) => x === before[i])).not.toContain(false);
    expect(finished(rooms).filter((x) => before.includes(x))).toEqual([]);
  });

  it.each(keys)('fronta 20-1, 27-2: výpočty nečtou části modelu, jejichž změnu přeskočí (%s)', (key) => {
    const m = sample(key);
    const roof = readsOf(m, roofed);
    expect([...NOT_BUILT, ...ROOM_PARTS].filter((p) => roof.has(p))).toEqual([]);
    const all = readsOf(m, results);
    expect(all.has('elements')).toBe(true);
    expect(NOT_BUILT.filter((p) => all.has(p))).toEqual([]);
  });
});
