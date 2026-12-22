// Hlídač výkonu: stejný výsledek a počet výpočtů (memo/work-counts.ts), ne milisekundy.
import { describe, expect, it } from 'vitest';
import { vec } from '../geometry/index.ts';
import type { Model } from '../model/types.ts';
import { wallGrid } from '../testing/wall-grid.ts';
import { allWalls } from '../wall/queries.ts';

describe('fronta 08-3: skupiny v náhledu', () => {
  it('fronta 08-3: náhled prvku mimo skupiny nechá obsah propojených instancí beze změny', () => {
    const g = wallGrid(2, 2);
    const memberIds = g.walls().map((w) => w.id);
    const [groupId] = g.run('group.create', { memberIds, name: 'Byt' });
    g.run('group.copy', { groupId, vector: { x: 0, y: 20000 }, count: 5 });
    const [free = ''] = g.run('wall.create', {
      storeyId: g.storeyId,
      typeId: g.typeId,
      path: { kind: 'line', start: vec(-9000, 0), end: vec(-9000, 5000) },
    });
    const m = g.editor.model;
    const p = g.editor.preview('selection.move', { wallIds: [free], vector: { x: 50, y: 0 } });
    expect(p?.groups).toBe(m.groups);
    expect(
      allWalls(p as Model)
        .filter((w) => m.elements[w.id] !== w)
        .map((w) => w.id),
    ).toEqual([free]);
  });
});
