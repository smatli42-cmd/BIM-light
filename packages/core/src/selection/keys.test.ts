// Klíče výběru rozhraní (revize 04-3, 52-2): každý druh z registru, který jde vybrat, má právě jeden klíč;
// stejné klíče bere příkaz selection.delete.
import { describe, expect, it } from 'vitest';
import { selectionDelete } from '../commands/edit/delete.ts';
import { ELEMENT_KINDS, rulesFor } from '../rules/cross-rules.ts';
import { kindsScene } from '../testing/kinds-scene.ts';
import { SELECTION_KEYS } from '../transform/types.ts';
import { PICK_KEYS, pickIdsOf, pickKeyOf, pickKeyOfKind, SECTION_PICK_KEY } from './keys.ts';

describe('revize 04-3: klíče výběru rozhraní jsou odvozené z registru druhů', () => {
  it('revize 04-3: klíče = klíče přesunu z registru + anotace okna řezu; selection.delete bere právě je', () => {
    expect(PICK_KEYS).toEqual([...SELECTION_KEYS, SECTION_PICK_KEY]);
    const params = selectionDelete.params as { properties: Record<string, unknown> };
    expect(Object.keys(params.properties).sort()).toEqual([...PICK_KEYS].sort());
  });

  it('revize 04-3: každý vybíratelný druh má klíč výběru; nevybíratelný (skupina, krov, vikýř) nemá', () => {
    for (const kind of ELEMENT_KINDS) {
      const r = rulesFor(kind);
      const key = pickKeyOfKind(kind);
      if (r.selectionKey) expect(key, kind).toBe(r.selectionKey);
      else if (r.selectable && r.home === 'section') expect(key, kind).toBe(SECTION_PICK_KEY);
      else expect(key, kind).toBeNull();
    }
    expect(['levelDim', 'sectionDim', 'compositionTag'].map((k) => pickKeyOfKind(k as never))).toEqual([
      SECTION_PICK_KEY,
      SECTION_PICK_KEY,
      SECTION_PICK_KEY,
    ]);
  });

  it('revize 04-3: id libovolných druhů se rozdělí podle klíčů; neznámé id se vynechá', () => {
    const f = kindsScene();
    const stair = Object.keys(f.model.stairs)[0]!;
    const electro = Object.keys(f.model.electroElements)[0]!;
    const wall = Object.values(f.model.elements).find((e) => e.category === 'wall')!.id;
    expect(pickKeyOf(f.model, stair)).toBe('stairIds');
    expect(pickKeyOf(f.model, 'neni')).toBeNull();
    expect(pickIdsOf(f.model, [stair, 'neni', wall, electro])).toEqual({
      stairIds: [stair],
      wallIds: [wall],
      electroIds: [electro],
    });
  });
});
