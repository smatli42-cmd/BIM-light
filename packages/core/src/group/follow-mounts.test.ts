// Revize 2026-12-24 (RD-17): přenos změny mezi propojenými skupinami nahradí jejich kusy novými. Předmět, který
// na nich leží a ve skupině není, musí přejít na nový kus – ne viset na smazané desce nebo skříni.
import { describe, expect, it } from 'vitest';
import type { Id } from '../ids/index.ts';
import { checkIntegrity } from '../integrity/check.ts';
import { fixture } from '../testing/fixture.ts';
import { leafMembers } from './members.ts';

const P = 'revize 2026-12-24 / RD-17';

function kitchen() {
  const f = fixture();
  const box = { storeyId: f.storeyId, width: 600, height: 870, depth: 600, plinth: 100 };
  const cabs = [0, 600].map((x) => f.run('cabinet.create', { ...box, point: { x, y: 0 } })[0] as Id);
  const [wt] = f.run('worktop.create', { cabinetIds: cabs });
  const wall = f.line({ x: 0, y: 700 }, { x: 1200, y: 700 });
  const [g] = f.run('group.create', { memberIds: [wall, ...cabs, wt], name: 'Linka' });
  const place = (template: string, point: object, mount: object) =>
    f.run('item.place', { template, storeyId: f.storeyId, point, mount })[0] as Id;
  const onTop = place('microwave', { x: 900, y: 300 }, { kind: 'face' });
  const inside = place('oven', { x: 300, y: 300 }, { kind: 'slot', cabinetId: cabs[0], path: [] });
  const [copy] = f.run('group.copy', { groupId: g, vector: { x: 5000, y: 0 } });
  const inCopy = () => leafMembers(f.model, copy as Id).filter((id) => f.model.cabinets[id]);
  return { f, onTop, inside, g: g as Id, inCopy };
}

describe(`${P}: předmět mimo skupinu na kusu propojené skupiny`, () => {
  it(`${P}: změna v kopii skupiny nechá mikrovlnku na desce a troubu ve skříni originálu`, () => {
    const { f, onTop, inside, g, inCopy } = kitchen();
    const before = [onTop, inside].map((id) => f.model.items[id]);
    f.run('cabinet.setCorpus', { cabinetId: inCopy()[1], depth: 580 });
    expect(checkIntegrity(f.model).map((i) => i.message)).toEqual([]);
    const members = leafMembers(f.model, g);
    const [a, b] = [onTop, inside].map((id) => f.model.items[id]);
    expect(members).toContain((a?.mount as { host: { worktop: Id } }).host.worktop);
    expect(members).toContain((b?.mount as { cabinetId: Id }).cabinetId);
    expect(a?.point).toEqual(before[0]?.point);
    expect(b?.point).toEqual(before[1]?.point);
    expect(a?.elevation).toBe(before[0]?.elevation);
  });

  it(`${P}: předmět na desce, která změnou v kopii zanikla, zůstane volně a program to řekne`, () => {
    const { f, onTop, inCopy } = kitchen();
    const r = f.editor.execute('selection.delete', { cabinetIds: inCopy() });
    expect(r.ok && r.notes?.join(' ')).toMatch(/zůstal volně na místě/);
    expect(checkIntegrity(f.model).map((i) => i.message)).toEqual([]);
    expect(f.model.items[onTop]).toBeDefined();
  });
});
