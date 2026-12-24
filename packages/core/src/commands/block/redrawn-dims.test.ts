// Kóty bloku Editoru 2D, jehož kresbu příkaz vymění za novou (docs/revize/2026-12-24-data-ai.md RD-100).
import { describe, expect, it } from 'vitest';
import { checkIntegrity } from '../../integrity/check.ts';
import { paperDrafts } from '../../sheet/paper-drafts.ts';
import { fixture } from '../../testing/fixture.ts';

type F = ReturnType<typeof fixture>;

/** Přidá kótu od základny k prvnímu bodu kresby bloku. */
function addDim(f: F, blockId: string) {
  const draft = paperDrafts(f.model, 'block', blockId)[0]!;
  const b = { kind: 'draft', draftId: draft.id, vertex: 1 };
  f.run('block.addDim', { blockId, orientation: 'horizontal', a: { kind: 'base' }, b, offset: -10 });
  expect(Object.keys(f.model.blocks[blockId]!.dims ?? {})).toHaveLength(1);
}

function expectClean(f: F, blockId: string) {
  expect(Object.keys(f.model.blocks[blockId]!.dims ?? {})).toHaveLength(0);
  expect(checkIntegrity(f.model).filter((i) => i.severity === 'error')).toEqual([]);
}

describe('revize 2026-12-24 RD-100: nová kresba bloku a kóty na staré', () => {
  it('RD-100: znovu otevřená značka předmětu nenechá kótu na smazané kresbě', () => {
    const f = fixture();
    const point = { x: 1300, y: 2750 };
    const [id] = f.run('item.place', { storeyId: f.storeyId, template: 'table', point });
    const typeId = f.model.items[id!]!.typeId;
    const [blockId] = f.run('itemType.editSymbol', { typeId, detail: 'medium' });
    addDim(f, blockId!);
    f.run('itemType.editSymbol', { typeId, detail: 'medium' });
    expectClean(f, blockId!);
  });

  it('RD-100: dráha lišty v jiné rovině nenechá kótu na smazané kresbě', () => {
    const f = fixture();
    const [cabinetId] = f.run('cabinet.create', {
      storeyId: f.storeyId,
      point: { x: 0, y: 0 },
      ...{ width: 1000, height: 900, depth: 600, plinth: 0, shelves: 0, doors: 0 },
    });
    f.run('cabinet.addProfilePart', { cabinetId, template: 'sokl-tvarovany', sides: ['front'] });
    const [blockId] = f.run('cabinet.editProfilePath', { cabinetId, partId: 'p1' });
    addDim(f, blockId!);
    f.run('cabinet.editProfilePath', { cabinetId, partId: 'p1', plane: 'front' });
    expectClean(f, blockId!);
  });
});
