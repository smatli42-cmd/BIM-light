// Drobnost S2 (připomínka uživatele 2026-12-21): tlačítko Seskupit v panelu výběru s popiskem podle výběru
// a popisek Tabu nad pracovní deskou.
import { describe, expect, it } from 'vitest';
import { fixture } from '../../../../packages/core/src/testing/fixture.ts';
import { groupActionLabel } from './assembly-group.ts';
import { candidateLabel } from './pick-cycle.ts';

const N = 'navrh-skupina-sestava S2 (drobnost)';
const BASE = { width: 600, height: 870, depth: 560, plinth: 100 };

function scene() {
  const f = fixture();
  const cab = (x: number) =>
    f.run('cabinet.create', { storeyId: f.storeyId, point: { x, y: 0 }, ...BASE })[0]!;
  const [a, b, c] = [cab(0), cab(2000), cab(4000)];
  const [wt] = f.run('worktop.create', { cabinetIds: [a] });
  const asm = (ids: string[]) => f.run('assembly.create', { memberIds: ids, name: 'S' })[0]!;
  return { f, a: a!, b: b!, c: c!, wt: wt!, asm };
}

describe(N, () => {
  it(`${N}: Tab nad pracovní deskou píše „Pracovní deska“, ne „Prvek“`, () => {
    const { f, wt } = scene();
    const label = candidateLabel(f.model, { kind: 'element', id: wt, ids: [wt], rep: wt });
    expect(label).toBe('Pracovní deska');
  });

  it(`navrh-skupina-sestava 3.1 (pokyn 2026-12-21): popisek Seskupit říká, co vznikne – volný nábytek = N. sestava, se sestavou ve výběru skupina`, () => {
    const { f, a, b, c, asm } = scene();
    expect(groupActionLabel(f.model, [a, b])).toBe('Seskupit (N. sestava)');
    const s1 = asm([a]);
    const s2 = asm([b]);
    expect(s1).not.toBe(s2);
    expect(groupActionLabel(f.model, [a, c])).toBe('Seskupit do skupiny');
    expect(groupActionLabel(f.model, [a, b])).toBe('Seskupit do skupiny');
  });
});
