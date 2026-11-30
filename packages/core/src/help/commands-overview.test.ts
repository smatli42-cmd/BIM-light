import { describe, expect, it } from 'vitest';
import { createCoreRegistry } from '../commands/all.ts';
import { commandGroups, commandOverview, helpParams, queryOverview } from './commands-overview.ts';

const T = 'návrh-nápovědy 4.1';

describe(`${T}: přehled příkazů se generuje z registru`, () => {
  const r = createCoreRegistry();

  it(`${T}: každý příkaz registru je v přehledu právě jednou, ve své skupině`, () => {
    const all = commandOverview(r).flatMap((g) => g.commands.map((c) => c.name));
    expect(all.length).toBe(r.list().length);
    expect(new Set(all).size).toBe(all.length);
    const wall = commandOverview(r, ['Stěna']);
    expect(wall).toHaveLength(1);
    expect(wall[0]?.commands.map((c) => c.name)).toContain('wall.create');
  });

  it(`${T}: klávesa a popis jsou ty z registru`, () => {
    const c = commandOverview(r)
      .flatMap((g) => g.commands)
      .find((x) => x.name === 'wall.create');
    expect(c?.shortcut).toBe(r.get('wall.create')?.shortcut);
    expect(c?.description).toBe(r.get('wall.create')?.description);
  });

  it(`${T}: parametry ze schématu – povinné, typ, výčet`, () => {
    const p = helpParams({
      type: 'object',
      required: ['a'],
      properties: { a: { type: 'number', description: 'Délka' }, b: { enum: ['x', 'y'] } },
    });
    expect(p).toEqual([
      { name: 'a', type: 'number', required: true, description: 'Délka' },
      { name: 'b', type: 'x | y', required: false, description: '' },
    ]);
  });

  it(`${T}: dotazy pro AI a seznam skupin`, () => {
    expect(queryOverview(r).length).toBe(r.listQueries().length);
    expect(commandGroups(r)).toEqual(expect.arrayContaining(['Stěna', 'Kóta', 'Střecha']));
  });
});
