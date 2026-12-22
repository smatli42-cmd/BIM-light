// AI scénář k Editoru typů oken (docs/maketa-editor-typu.md): „jen u těch dvou oken změň typ“ = kopie typu
// s přiřazením kusů; ostění střešního okna. Jen JSON voláními nástrojů.
import { describe, expect, it } from 'vitest';
import { must, room, start } from './scenario-helpers.ts';

interface TypeRow {
  id: string;
  mark: string;
  instances: number;
  roof?: { reveal: { top: string; bottom: string } } | null;
}

describe('AI scénář: kopie typu okna pro vybrané kusy a ostění střešního okna', () => {
  it('maketa-editor-typu / 6, 9.5: kopie pro jedno okno, úprava kopie, nový typ střešního okna', () => {
    const c = start();
    const walls = room(c);
    const wallId = must(walls[1]);
    const place = (x: number) =>
      must(c.ai.call<string[]>('window.place', { wallId, template: 'okno-1k', center: { x, y: 4000 } })[0]);
    const [first] = [place(1500), place(4500)];
    const types = () => c.ai.call<TypeRow[]>('windowType.list');
    const o1 = must(types()[0]);
    c.ai.call('windowType.duplicate', { typeId: o1.id, openingIds: [first] });
    const o2 = must(types().find((t) => t.mark === 'O2'));
    expect([must(types()[0]).instances, o2.instances]).toEqual([1, 1]);
    c.ai.call('windowType.update', { typeId: o2.id, reveals: { interior: { kind: 'splay', width: 100 } } });

    const [roof] = c.ai.call<string[]>('windowType.create', { template: 'stresni-kyvne-78x118' });
    c.ai.call('windowType.update', { typeId: must(roof), roof: { reveal: { bottom: 'normal' } } });
    expect(must(types().find((t) => t.id === roof)).roof?.reveal).toEqual({
      top: 'horizontal',
      bottom: 'normal',
    });
  });
});
