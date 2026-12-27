// Kopie celé kuchyňské linky (průchod nábytkem 2026-12-27): výběr linky jsou její kusy, kopie má i pracovní desku,
// dřez, varnou desku, troubu a digestoř – každou jednou a na kopiích skříněk.
import { expect, it } from 'vitest';
import { must, start } from '../ai/scenario-helpers.ts';

const P = 'průchod nábytkem 2026-12-27 / kopie linky';
interface Item {
  id: string;
  typeId: string;
  mount?: { kind: string; cabinetId?: string };
}

function kitchen() {
  const c = start();
  const { storeyId } = c;
  const row = { kind: 'kitchen', storeyId, point: { x: 0, y: 0 }, width: 2400 };
  const made = c.ai.call<string[]>('assembly.createRow', row);
  const top = must(made.at(-1));
  const on = (template: string, cabinet: string) =>
    must(
      c.ai.call<string[]>('item.place', {
        template,
        mount: { kind: 'face', side: 'top', host: { worktop: top, cabinet }, u: 300, v: 280 },
      })[0],
    );
  on('sink', must(made[2]));
  c.ai.call('appliance.placeHood', { hobId: on('hob', must(made[4])) });
  c.ai.call('item.place', { template: 'oven', mount: { kind: 'slot', cabinetId: made[4] } });
  type Asm = { id: string; memberIds: string[]; worktopIds: string[] };
  return {
    c,
    asms: () => c.ai.call<Asm[]>('assembly.list'),
    items: () => c.ai.call<{ items: Item[] }>('item.list').items,
  };
}

const kinds = (list: Item[]) => list.map((x) => x.typeId).sort();

it(`${P}: posunutá kopie`, () => {
  const t = kitchen();
  const before = t.items();
  expect(before).toHaveLength(4);
  const cabinetIds = must(t.asms()[0]).memberIds;
  t.c.ai.call('selection.copy', { cabinetIds, vector: { x: 0, y: -3000 } });
  const [a, b] = t.asms();
  expect([must(a).worktopIds.length, must(b).worktopIds.length]).toEqual([1, 1]);
  const copies = t.items().filter((x) => !before.some((o) => o.id === x.id));
  expect(kinds(copies)).toEqual(kinds(before));
  const oven = must(copies.find((x) => x.mount?.kind === 'slot'));
  expect(must(b).memberIds.concat(must(a).memberIds)).toContain(oven.mount?.cabinetId);
  expect(cabinetIds).not.toContain(oven.mount?.cabinetId);
});

it(`${P}: otočená kopie; kopie jediné skříňky linky desku nebere`, () => {
  const t = kitchen();
  const cabinetIds = must(t.asms()[0]).memberIds;
  t.c.ai.call('selection.copy', { cabinetIds: cabinetIds.slice(0, 1), vector: { x: 0, y: -6000 } });
  expect(t.c.ai.call<unknown[]>('worktop.list')).toHaveLength(1);
  expect(t.items()).toHaveLength(4);
  t.c.ai.call('selection.transform', {
    ...{ cabinetIds, rotate: { center: { x: 0, y: -2000 }, angleDeg: 90 }, copy: true },
  });
  expect(t.c.ai.call<unknown[]>('worktop.list')).toHaveLength(2);
  expect(t.items()).toHaveLength(8);
});
