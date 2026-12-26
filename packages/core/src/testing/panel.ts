// Pomocníci testů čalouněných panelů (docs/STAV-nabytek-atyp.md, „Čalouněný panel“): skříň, dílec, panel a jeho obálka.
import { cabinetFrame, toLocal } from '../cabinet/frame.ts';
import { itemSolids } from '../item/solids.ts';
import type { Fixture } from './fixture.ts';

function must<T>(v: T | undefined): T {
  if (v === undefined) throw new Error('v testovacím modelu to není');
  return v;
}

export const cabinet = (f: Fixture, x: number, more: object = {}) =>
  must(
    f.run('cabinet.create', {
      storeyId: f.storeyId,
      point: { x, y: 0 },
      ...{ width: 800, height: 900, depth: 500, plinth: 0, doors: 2 },
      ...more,
    })[0],
  );

export const board = (f: Fixture, id: string, test: string | RegExp) =>
  must(
    must(f.model.cabinets[id]).boards.find((b) =>
      typeof test === 'string' ? b.name === test : test.test(b.gen ?? ''),
    ),
  );

export const panel = (f: Fixture, mount: object, params: object = {}, more: object = {}) =>
  must(f.run('item.place', { template: 'cushionPanel', mount, params, ...more })[0]);

/** Obálka panelu v soustavě skříně. */
export function boxIn(f: Fixture, id: string, cab: string) {
  const c = must(f.model.cabinets[cab]);
  const fr = cabinetFrame(f.model, c);
  const pts = itemSolids(f.model, must(f.model.items[id])).flatMap((s) => s.faces.flat());
  const l = pts.map((p) => ({ ...toLocal(fr, p), z: p.z - fr.z0 }));
  const range = (k: 'x' | 'y' | 'z') => [
    Math.round(Math.min(...l.map((p) => p[k])) * 10) / 10,
    Math.round(Math.max(...l.map((p) => p[k])) * 10) / 10,
  ];
  return { x: range('x'), y: range('y'), z: range('z') };
}
