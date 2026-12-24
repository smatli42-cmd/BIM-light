// Smazaná vnořená skupina (docs/revize/2026-12-24-data-ai.md RD-109, nález zátěžové zkoušky).
import { describe, expect, it } from 'vitest';
import { checkIntegrity } from '../integrity/check.ts';
import { fixture } from '../testing/fixture.ts';

function scene() {
  const f = fixture();
  const wall = (y: number) =>
    f.run('wall.create', {
      storeyId: f.storeyId,
      typeId: f.type('Zdivo 300'),
      path: { kind: 'line', start: { x: 0, y }, end: { x: 4000, y } },
    })[0] as string;
  const group = (memberIds: string[]) => f.run('group.create', { memberIds })[0] as string;
  const inner = group([wall(0)]);
  const other = wall(3000);
  return { f, inner, other, group };
}

describe('revize 2026-12-24 RD-109: smazaná vnořená skupina', () => {
  it('RD-109: vnější skupina ji mezi členy nenechá', () => {
    const { f, inner, other, group } = scene();
    const outer = group([inner, other]);
    f.run('group.delete', { groupIds: [inner] });
    expect(f.model.groups[outer]?.memberIds).toEqual([other]);
    expect(checkIntegrity(f.model)).toEqual([]);
  });

  it('RD-109: skupina jen ze smazaných skupin zanikne s nimi', () => {
    const { f, inner, other, group } = scene();
    const second = group([other]);
    group([inner, second]);
    f.run('group.delete', { groupIds: [inner, second] });
    expect(Object.keys(f.model.groups)).toEqual([]);
    expect(Object.keys(f.model.groupTypes)).toEqual([]);
  });
});
