// command.run: zkrácení odpovědi dotazu (fields, limit, offset) a zápis, který nic nezměnil.
import { describe, expect, it } from 'vitest';
import { sequentialIds } from '../ids/index.ts';
import { createEmptyProject } from '../model/create.ts';
import { AiSession } from './session.ts';

const P = 'základy 6 / command.run';

function house() {
  const newId = sequentialIds();
  const s = new AiSession(createEmptyProject(newId, 'Dům'), { newId });
  const info = s.call('command.run', { name: 'project.info' }).data as Record<
    'storeys' | 'wallTypes',
    { id: string }[]
  >;
  const args = { storeyId: info.storeys[0]?.id, typeId: info.wallTypes[0]?.id };
  const points = [0, 1, 2, 3].map((i) => ({ x: i * 3000, y: (i % 2) * 3000 }));
  const made = s.call('command.run', { name: 'wall.chain', args: { ...args, points } }).data as {
    created: string[];
  };
  return { s, ids: made.created };
}

describe(P, () => {
  it(`${P}: fields, limit a offset zkrátí seznam; další stránka přes nextOffset`, () => {
    const { s, ids } = house();
    const run = (p: object) => s.call('command.run', { name: 'wall.list', ...p });
    expect(run({ fields: ['id'] }).data).toEqual(ids.map((id) => ({ id })));
    expect(run({ fields: ['id'], limit: 2 }).data).toEqual({
      total: 3,
      items: ids.slice(0, 2).map((id) => ({ id })),
      nextOffset: 2,
    });
    expect(run({ fields: ['id'], limit: 2, offset: 2 }).data).toEqual({ total: 3, items: [{ id: ids[2] }] });
    expect(s.call('command.run', { name: 'project.info', fields: ['name'] }).data).toEqual({ name: 'Dům' });
  });

  it(`${P}: chybné zkrácení řekne, co jde`, () => {
    const { s } = house();
    const msg = (p: object) => s.call('command.run', { name: 'wall.list', ...p }).error?.message;
    expect(msg({ fields: ['nazev'] })).toMatch(/nazev ve výsledku není.*typeName/);
    expect(msg({ fields: [] })).toMatch(/neprázdné pole/);
    expect(msg({ limit: 0 })).toMatch(/od 1/);
    expect(s.call('command.run', { name: 'project.info', limit: 1 }).error?.message).toMatch(/vrací objekt/);
  });

  it(`${P}: zápis, který nic nezměnil, to řekne (posun stěny o nulu); skutečná změna ne`, () => {
    const { s, ids } = house();
    const move = (vector: object, dryRun = false) =>
      s.call('command.run', { name: 'wall.move', args: { wallIds: [ids[0]], vector }, dryRun }).data;
    expect(move({ x: 0, y: 0 })).toMatchObject({ unchanged: expect.stringMatching(/nic nezměnil/) });
    expect(move({ x: 0, y: 0 }, true)).toHaveProperty('unchanged');
    expect(move({ x: 0, y: -500 }, true)).not.toHaveProperty('unchanged');
    expect(move({ x: 0, y: -500 })).not.toHaveProperty('unchanged');
  });
});
