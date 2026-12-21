// navrh-skupina-sestava 3.1 a 3.2: co vytvoří Seskupit a převod skupiny z nábytku na sestavu.
import { describe, expect, it } from 'vitest';
import { furnitureGroup, must, start } from '../ai/scenario-helpers.ts';

const kitchen = () => {
  const c = start();
  const box = { storeyId: c.storeyId, width: 600, height: 870, depth: 560, plinth: 100 };
  const cabs = [0, 600].map((x) =>
    must(c.ai.call<string[]>('cabinet.create', { ...box, point: { x, y: 0 } })[0]),
  );
  return { c, cabs };
};

describe('navrh-skupina-sestava', () => {
  it('navrh-skupina-sestava 3.2: propojená instance se převede sama, ostatní instance zůstanou skupinou', () => {
    const { c, cabs } = kitchen();
    const [g] = furnitureGroup(c, cabs, 'Pult');
    c.ai.call('group.copy', { groupId: g, vector: { x: 0, y: 2000 }, count: 1, linked: true });
    c.ai.call('group.toAssembly', { groupId: g });
    const groups = c.ai.call<{ name: string }[]>('group.list');
    expect(groups.map((x) => x.name)).toEqual(['Pult']);
    expect(c.ai.call<unknown[]>('assembly.list')).toHaveLength(1);
  });

  it('navrh-skupina-sestava 3.2: převod propojené kopie zachová typ skupiny, má-li další kopie', () => {
    const { c, cabs } = kitchen();
    const [g, typeId] = furnitureGroup(c, cabs, 'Pult');
    c.ai.call('group.copy', { groupId: g, vector: { x: 0, y: 2000 }, count: 1, linked: true });
    const before = c.ai.call<{ id: string; typeId: string; instances: string[] }[]>('group.list');
    expect(before.filter((x) => x.typeId === typeId)).toHaveLength(2);
    c.ai.call('group.toAssembly', { groupId: g });
    const after =
      c.ai.call<{ id: string; typeId: string; name: string; instances: string[] }[]>('group.list');
    // Typ zůstal (jeho druhá instance se bez něj nesmí rozbít) a patří už jen kopii.
    expect(after).toHaveLength(1);
    expect(after[0]).toMatchObject({ typeId, name: 'Pult' });
    expect(after[0]!.id).not.toBe(g);
  });

  it('navrh-skupina-sestava 3.2: skupinu se stěnou převést nejde, důvod je v chybě', () => {
    const { c, cabs } = kitchen();
    const [w] = c.ai.call<string[]>('wall.chain', {
      storeyId: c.storeyId,
      typeId: c.typeId,
      points: [
        { x: 0, y: 1000 },
        { x: 2000, y: 1000 },
      ],
    });
    const [g] = c.ai.call<string[]>('group.create', { memberIds: [...cabs, must(w)] });
    expect(() => c.ai.call('group.toAssembly', { groupId: g })).toThrow(/jiné prvky/);
  });
});
