// Čalouněný panel na lavici a u nohou stolu (styk etap 2 a 4 menu nábytku, docs/STAV-nabytek-menu.md S-3). Data vymyšlená.
import { describe, expect, it } from 'vitest';
import type { Id } from '../ids/index.ts';
import { fixture } from '../testing/fixture.ts';
import { ghostBox } from './ghost-box.ts';
import { clashesOfPanel } from './panel-clash.ts';
import type { Item } from './types.ts';

const T = 'STAV-nabytek-menu S-3';

function rig(template: string) {
  const f = fixture();
  const made = f.run('cabinet.createFromTemplate', { template, storeyId: f.storeyId, point: { x: 0, y: 0 } });
  const id = made[0] as Id;
  const c = () => f.model.cabinets[id]!;
  const place = (gen: string, side: string) => {
    const b = c().boards.find((x) => x.gen === gen)!;
    const mount = { kind: 'face', host: { board: [id, b.id] }, side, edges: { left: 100, top: 100 } };
    const params = { width: 300, height: 200, thickness: 30 };
    const r = f.run('item.place', { template: 'cushionPanel', params, mount });
    return () => f.model.items[r[0] as Id] as Item;
  };
  return { f, id, c, place };
}

describe(`${T}: panel leží na pěně`, () => {
  it.each([
    ['kit:seat', 'top'],
    ['kit:backrest', 'front'],
  ])(`${T}: na %s lavice není panel utopený v pěně a kontrola nic nehlásí`, (gen, side) => {
    const { f, id, place } = rig('bench');
    const it2 = place(gen, side);
    expect(clashesOfPanel(f.model, it2().id)).toEqual([]);
    const at = () => ({ ...it2().point, z: it2().elevation });
    const soft = at();
    const ghost = ghostBox(f.model, it2());
    // Bez čalounění se panel vrátí na desku.
    const fittingIds = f.model.cabinets[id]!.fittings!.filter((x) => x.kind === 'upholstery').map(
      (x) => x.id,
    );
    f.run('cabinet.removeFitting', { cabinetId: id, fittingIds });
    const d = side === 'top' ? soft.z - at().z : at().y - soft.y;
    expect(d).toBeGreaterThan(20);
    const now = ghostBox(f.model, it2());
    const k = side === 'top' ? 'z' : 'y';
    expect(Math.abs(ghost!.back[0]![k] - now!.back[0]![k])).toBeCloseTo(d);
  });
});

it(`${T}: náraz panelu do nohy stolu se jmenuje po noze`, () => {
  const f = fixture();
  const size = { width: 1800, depth: 900, height: 750, shape: 'rect', base: 'legs' };
  const id = f.run('cabinet.createTable', { storeyId: f.storeyId, point: { x: 0, y: 0 }, ...size })[0] as Id;
  const top = f.model.cabinets[id]!.boards[0]!.id;
  const mount = { kind: 'face', host: { board: [id, top] }, side: 'bottom', u: 150, v: 150, angle: 0 };
  const params = { width: 300, height: 300, thickness: 30 };
  const itemId = f.run('item.place', { template: 'cushionPanel', params, mount })[0] as Id;
  expect(clashesOfPanel(f.model, itemId).map((x) => x.message)).toEqual([
    expect.stringMatching(/naráží do dílu noha/),
  ]);
});
