// Neplatné číslo v poli kóty (standard ručního kreslení 2.13): řekne proč, nic se nezmění a nehlásí jinou příčinu.
import { describe, expect, it } from 'vitest';
import { toolBench } from '../testing/tool-bench.ts';
import { draftDimEdit, openDimValueEdit } from './tools/draft-edit/dim-edit.ts';
import { editPerm } from './value-edit.ts';

const WHY = 'Hodnota kóty musí být číslo větší než 0.';

describe('standard-rucni-kresleni 2.13: číslo kóty', () => {
  it('standard-rucni-kresleni 2.13: trvalá kóta – nula, záporné číslo a text řeknou proč, prázdné pole mlčí', () => {
    const b = toolBench();
    [0, 3000].forEach((x) => b.wall({ x, y: 0 }, { x, y: 4000 }));
    b.s.setTool('dimension');
    b.click(0, 1000);
    b.click(3000, 1000);
    b.click(1500, 5000);
    const dim = Object.values(b.s.model.dimensions)[0]!;
    editPerm(b.s, { id: dim.id, dim, textRect: { x: 0, y: 0, w: 0, h: 0 } } as never);
    const before = b.s.model;
    for (const text of ['0', '-500', 'abc']) b.s.valueEdit?.commit(text);
    expect(b.bad()).toEqual([WHY, WHY, WHY]);
    b.s.valueEdit?.commit(' ');
    expect(b.bad()).toHaveLength(3);
    expect(b.s.model).toBe(before);
  });

  it('standard-rucni-kresleni 2.21: kóta 2D – nula neřekne „Kóta není navázaná“', () => {
    const b = toolBench();
    const shape = {
      kind: 'dim',
      dim: 'aligned',
      points: [
        { x: 0, y: 0 },
        { x: 3000, y: 0 },
        { x: 1500, y: 500 },
      ],
    };
    const r = b.s.run('draft.create', { storeyId: b.s.storeyId, shape });
    const edit = draftDimEdit(b.s, r.ok ? (r.created[0] ?? null) : null)!;
    openDimValueEdit(b.s, edit, (p) => p);
    b.s.valueEdit?.commit('0');
    expect(b.bad()).toEqual([WHY]);
    expect(b.s.menu).toBeNull();
  });
});
