// Společný dům pro testy schodiště a zábradlí z revize 2026-12-24 (dvě podlaží, předvolby, desky, sloupky).
import { stairGeometry, type StairGeometry } from './geometry.ts';
import { testEditor } from './test-editor.ts';
import { must } from '../ai/scenario-helpers.ts';
import { allRailings, railingGeometry } from '../railing/geometry.ts';
import type { Vec2 } from '../geometry/index.ts';

export const vec = (x: number, y: number): Vec2 => ({ x, y });

/** Dům 1.NP a 2.NP po 3000 mm. */
export function house() {
  const e = testEditor();
  e.call('storey.update', { storeyId: e.storeyId, height: 3000 });
  const [up] = e.call<string[]>('storey.create', { name: '2.NP', elevation: 3000, height: 3000 });
  const preset = (shape: string, p: Record<string, unknown> = {}) =>
    must(e.call<string[]>('stair.createPreset', { storeyId: e.storeyId, shape, origin: vec(0, 0), ...p })[0]);
  const slab = (a: Vec2, b: Vec2, p: Record<string, unknown> = {}) => {
    const typeId = must(Object.values(e.model().slabTypes).find((x) => x.name === 'ŽB strop 250')).id;
    return must(
      e.call<string[]>('slab.create', { storeyId: up, typeId, topOffset: 0, rect: { a, b }, ...p })[0],
    );
  };
  const geo = (id: string): StairGeometry => {
    const g = stairGeometry(e.model(), must(e.model().stairs[id]));
    if (typeof g === 'string') throw new Error(g);
    return g;
  };
  const rail = (id?: string) => {
    const r = must(allRailings(e.model()).find((x) => !id || x.id === id));
    const g = railingGeometry(e.model(), r);
    if (typeof g === 'string') throw new Error(g);
    return g;
  };
  /** Sloupky: x, spodek a délka (svislý rozměr). */
  const posts = () =>
    rail()
      .parts.bars.filter((b) => b.kind === 'post')
      .map((b) => ({ x: b.a.x, z: b.a.z, length: Math.abs(b.b.z - b.a.z) }));
  return { ...e, up: must(up), preset, slab, geo, rail, posts };
}
