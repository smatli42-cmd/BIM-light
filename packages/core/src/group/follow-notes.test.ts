// Revize 08-2: přenos změny mezi propojenými instancemi skupiny – co cestou zanikne, příkaz ohlásí.
// Zachování id prvků v ostatních instancích je odložené (docs/STAV-chyby-prikazu.md, Otevřené 08-2).
import { describe, expect, it } from 'vitest';
import { vec } from '../geometry/index.ts';
import { checkIntegrity } from '../integrity/index.ts';
import { fixture } from '../testing/fixture.ts';
import { lostAnnotationsNote } from './follow-notes.ts';
import { leafMembers } from './members.ts';

function linked() {
  const f = fixture();
  const w = f.line(vec(0, 0), vec(4000, 0));
  const [g = ''] = f.run('group.create', { memberIds: [w], name: 'S1' });
  const [g2 = ''] = f.run('group.copy', { groupId: g, vector: vec(0, 6000) });
  const [w2 = ''] = leafMembers(f.model, g2);
  return { f, w, g, g2, w2 };
}
const lengthen = (f: ReturnType<typeof fixture>, w: string) =>
  f.editor.execute('wall.moveEndpoint', { wallId: w, end: 'end', point: vec(5000, 0) });

describe('revize 08-2: přenos změny do propojených instancí', () => {
  it('revize 08-2: kóta ven ze skupiny a značka typu, které přenos smaže, se ohlásí', () => {
    const { f, w, g2, w2 } = linked();
    const outside = f.line(vec(0, 9000), vec(4000, 9000));
    const [dim = ''] = f.run('dimension.create', {
      kind: 'linear',
      refs: [
        { wallId: w2, face: 'ref' },
        { wallId: outside, face: 'ref' },
      ],
      viewId: f.viewId,
    });
    const [tag = ''] = f.run('wallTag.create', { wallIds: [w2], viewId: f.viewId });
    const r = lengthen(f, w);
    expect(r.ok ? '' : r.error.message).toBe('');
    expect(f.model.dimensions[dim]).toBeUndefined();
    expect(f.model.wallTags[tag]).toBeUndefined();
    expect(r.ok && r.notes).toEqual([lostAnnotationsNote(2)]);
    expect(leafMembers(f.model, g2)).toHaveLength(1);
    expect(checkIntegrity(f.model)).toEqual([]);
    f.editor.undo();
    expect(f.model.dimensions[dim]).toBeDefined();
    expect(f.model.wallTags[tag]).toBeDefined();
  });

  it('revize 08-2: přenos, který nic mimo skupinu nesmaže, nehlásí nic', () => {
    const { f, w } = linked();
    const r = lengthen(f, w);
    expect(r.ok && r.notes).toBeFalsy();
  });

  it('revize 08-2: hláška skloňuje počet', () => {
    expect(lostAnnotationsNote(1)).toContain('1 kótu nebo značku, která nebyla');
    expect(lostAnnotationsNote(3)).toContain('3 kóty nebo značky, které nebyly');
    expect(lostAnnotationsNote(7)).toContain('7 kót nebo značek, které nebyly');
  });

  // Očekávané selhání: přenos dnes nahrazuje prvky ostatních instancí kopiemi s novými id (STAV-skupiny,
  // Rozhodl Code 3). Oprava = párovat prvky podle pořadí členů a id cílové instance zachovat; čeká na
  // rozhodnutí uživatele (docs/STAV-chyby-prikazu.md, Otevřené 08-2).
  it.fails('revize 08-2 (odloženo): úprava jedné instance nezmění id prvků ostatních instancí', () => {
    const { f, w, g2, w2 } = linked();
    lengthen(f, w);
    expect(leafMembers(f.model, g2)).toEqual([w2]);
  });
});

/** Stěna a schodiště ve skupině a její kopie; `railing` na schodišti kopie, pak změna stěny ve zdroji. */
function stairGroup(railing: (f: ReturnType<typeof fixture>, stairId: string) => string) {
  const f = fixture();
  const w = f.line(vec(0, 0), vec(4000, 0));
  const [stair = ''] = f.run('stair.createPreset', {
    storeyId: f.storeyId,
    shape: 'straight',
    origin: vec(1200, 1500),
    width: 1000,
    railings: 'none',
  });
  const [g = ''] = f.run('group.create', { memberIds: [w, stair], name: 'S2' });
  const [g2 = ''] = f.run('group.copy', { groupId: g, vector: vec(0, 6000) });
  const member = (id: string, of: 'stairs' | 'elements') =>
    leafMembers(f.model, id).find((x) => f.model[of][x]) ?? '';
  const rail = railing(f, member(g2, 'stairs'));
  expect(f.model.railings[rail]).toBeDefined();
  const count = Object.keys(f.model.railings).length;
  const r = lengthen(f, member(g, 'elements'));
  expect(r.ok ? '' : r.error.message).toBe('');
  return { notes: (r.ok && r.notes) || [], lost: count - Object.keys(f.model.railings).length };
}

const LOST = 'Zábradlí v přepsané instanci skupiny zaniklo (Zpět ho vrátí).';

describe('fronta R1204-6: zábradlí zaniklé přenosem se ohlásí', () => {
  it('fronta R1204-6: zábradlí po desce přepsané instance, které členem není, zmizí s hláškou', () => {
    const f = fixture();
    const w = f.line(vec(0, 0), vec(4000, 0));
    const rect = { a: vec(0, 500), b: vec(3000, 2500) };
    const typeId = Object.keys(f.model.slabTypes)[0];
    const [slab = ''] = f.run('slab.create', { storeyId: f.storeyId, typeId, rect });
    const [g = ''] = f.run('group.create', { memberIds: [w, slab] });
    const [g2 = ''] = f.run('group.copy', { groupId: g, vector: vec(0, 6000) });
    const slabId = leafMembers(f.model, g2).find((id) => f.model.elements[id]?.category === 'slab');
    const segments = [{ kind: 'slab-edge', slabId, from: 0, to: 1 }];
    f.run('railing.create', { storeyId: f.storeyId, segments });
    const r = lengthen(f, w);
    expect(Object.keys(f.model.railings)).toEqual([]);
    expect(r.ok && r.notes).toContain(LOST);
  });

  it('návrhy 12-30 / A20: zábradlí jen na schodišti má v každé instanci nástupce, hláška nepřijde', () => {
    const { notes, lost } = stairGroup(
      (f, stairId) => f.run('railing.createOnStair', { stairId, side: 'left' })[0] ?? '',
    );
    expect(lost).toBe(0);
    expect(notes).not.toContain(LOST);
  });
});
