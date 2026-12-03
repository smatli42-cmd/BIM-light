// Výběr jako jeden záznam po klíčích z registru druhů (revize 04-3, 52-2, 52-1).
import {
  buildSample,
  createGlobalId,
  PICK_KEYS,
  SAMPLES,
  SELECTION_KEYS,
  type Id,
  type Model,
} from '@bim-light/core';
import { describe, expect, it } from 'vitest';
import { moveSelectionParams } from './move-selection.ts';
import { Selection } from './selection.ts';

const first = (m: Model, part: 'stairs' | 'railings' | 'electroElements' | 'drafts' | 'planLevelDims') =>
  Object.keys(m[part])[0] as Id;
const wallsOf = (m: Model) =>
  Object.values(m.elements)
    .filter((e) => e.category === 'wall')
    .map((e) => e.id);

describe('revize 04-3: výběr je jeden záznam „klíč výběru → id“', () => {
  it('revize 52-2: only vybere jeden druh, setKinds víc druhů; ostatní druhy se zruší', () => {
    const sel = new Selection();
    sel.only('stairIds', ['s1']);
    expect(sel.byKind()).toEqual({ stairIds: ['s1'] });
    expect(sel.singleStair).toBe('s1');
    sel.setKinds({ wallIds: ['w1', 'w1', 'w2'], slabIds: ['d1'] });
    expect(sel.byKind()).toEqual({ wallIds: ['w1', 'w2'], slabIds: ['d1'] });
    expect(sel.stairs).toEqual([]);
    expect(sel.single).toBeNull();
    sel.clear();
    expect(sel.empty).toBe(true);
    expect(sel.byKind()).toEqual({});
  });

  it('revize 52-1: add slučuje po klíčích a nic neubere; remove a toggle mění jen svůj druh', () => {
    const sel = new Selection();
    sel.setKinds({ stairIds: ['s1'], railingIds: ['z1'], wallIds: ['w1'] });
    sel.add({ wallIds: ['w1', 'w2'], roofIds: ['r1'] });
    expect(sel.byKind()).toEqual({
      wallIds: ['w1', 'w2'],
      roofIds: ['r1'],
      stairIds: ['s1'],
      railingIds: ['z1'],
    });
    sel.remove({ wallIds: ['w1'] });
    sel.toggle('stairIds', 's1');
    sel.toggle('draftIds', 'c1');
    expect(sel.byKind()).toEqual({ wallIds: ['w2'], roofIds: ['r1'], railingIds: ['z1'], draftIds: ['c1'] });
    expect(sel.has('z1')).toBe(true);
    expect(sel.has('s1')).toBe(false);
    expect(sel.ids(['draftIds']).sort()).toEqual(['r1', 'w2', 'z1']);
  });

  it('revize 04-3: klíče výběru jsou z registru – druh bez vlastního kódu ve výběru (elektro) funguje sám', () => {
    const sel = new Selection();
    for (const key of PICK_KEYS) {
      sel.only(key, ['x']);
      expect(sel.of(key), key).toEqual(['x']);
      expect(sel.sole(key), key).toBe('x');
      expect(sel.byKind(), key).toEqual({ [key]: ['x'] });
      expect(sel.empty).toBe(false);
    }
    sel.only('electroIds', ['e1']);
    expect(moveSelectionParams(sel)).toEqual({ electroIds: ['e1'] });
    // Přesun bere jen klíče společné služby přesunu (anotace okna řezu mají vlastní tažení).
    sel.setKinds({ levelDimIds: ['k1'], planLevelDimIds: ['k2'] });
    expect(moveSelectionParams(sel)).toEqual({ planLevelDimIds: ['k2'] });
    expect(sel.levelDims.sort()).toEqual(['k1', 'k2']);
    for (const key of SELECTION_KEYS) expect(PICK_KEYS).toContain(key);
  });

  it('revize 04-3: po smazání prvku se výběr pročistí pro každý druh; id cizího druhu pod klíčem zmizí', () => {
    const m = buildSample(
      SAMPLES.find((x) => x.key === 'registr-druhu')!,
      createGlobalId,
    );
    const sel = new Selection();
    const [w1, w2] = wallsOf(m) as [Id, Id];
    const ids = {
      wallIds: [w1, w2],
      stairIds: [first(m, 'stairs')],
      railingIds: [first(m, 'railings')],
      electroIds: [first(m, 'electroElements')],
      draftIds: [first(m, 'drafts')],
      planLevelDimIds: [first(m, 'planLevelDims')],
    };
    sel.setKinds(ids);
    const before = sel.version;
    sel.prune(m);
    expect(sel.byKind()).toEqual(ids);
    expect(sel.version, 'beze změny se seznamy nenahrazují').toBe(before);
    const { [ids.stairIds[0]!]: _gone, ...stairs } = m.stairs;
    const { [w1]: _wall, ...elements } = m.elements;
    sel.prune({ ...m, stairs, elements });
    expect(sel.byKind()).toEqual({ ...ids, wallIds: [w2], stairIds: undefined });
    expect(sel.version).toBeGreaterThan(before);
    sel.setKinds({ wallIds: [ids.draftIds[0]!], levelDimIds: [ids.planLevelDimIds[0]!] });
    sel.prune(m);
    expect(sel.empty).toBe(true);
  });

  it('pravidla-interakce / výběr: líc stěny zůstane jen u vybrané místnosti', () => {
    const sel = new Selection();
    sel.only('roomIds', ['m1']);
    sel.face = { roomId: 'm1', wallId: 'w1', side: 'ref' };
    sel.add({ wallIds: ['w1'] });
    expect(sel.face).not.toBeNull();
    sel.only('wallIds', ['w1']);
    expect(sel.face).toBeNull();
  });
});
