import { describe, expect, it } from 'vitest';
import { nextTypeMark } from '../../model/next-mark.ts';
import { fixture, type Fixture } from '../../testing/fixture.ts';

const slabTypes = (f: Fixture) => Object.values(f.model.slabTypes);
const roofTypes = (f: Fixture) => Object.values(f.model.roofTypes);
const byMark = (all: { mark: string; id: string }[], mark: string) => all.find((t) => t.mark === mark)!.id;
const RECT = { a: { x: 0, y: 0 }, b: { x: 6000, y: 4000 } };

function slab(f: Fixture, typeId: string): string {
  return f.run('slab.create', { storeyId: f.storeyId, typeId, rect: RECT })[0]!;
}
function roof(f: Fixture, typeId: string): string {
  const shape = { shape: 'gable', slope: 35, refOffset: 3000 };
  return f.run('roof.create', { storeyId: f.storeyId, typeId, rect: RECT, ...shape })[0]!;
}

describe('maketa-editor-typu-ostatni / 1: Nový ▾, Upravit jen kopii, náhrada a vyčištění', () => {
  it('další volná značka drží písmeno', () => {
    expect(nextTypeMark(['P1', 'P2', 'D1'], 'P1')).toBe('P3');
    expect(nextTypeMark(['P1'], 'D1')).toBe('D1');
    expect(nextTypeMark([''], '')).toBe('T1');
  });

  it('nový typ ze vzoru: vlastní skladba, volný název a značka, jde i podruhé', () => {
    const f = fixture();
    const [a] = f.run('slabType.create', { template: 'rc-250' });
    expect(f.model.slabTypes[a!]).toMatchObject({ name: 'ŽB strop 250 (2)', mark: 'D3', loadBearing: true });
    const [b] = f.run('slabType.create', { template: 'flat-warm-tapered' });
    expect(f.model.slabTypes[b!]!.slabFunction).toBe('roof');
    const [r] = f.run('roofType.create', { template: 'tiles-240' });
    expect(f.model.roofTypes[r!]).toMatchObject({ name: 'Šikmá střecha, pálená krytina (2)', mark: 'R4' });
    const [w] = f.run('wallType.create', { template: 'external-465' });
    expect(f.model.wallTypes[w!]).toMatchObject({ name: 'Obvodová zateplená 465 (2)' });
    expect(f.model.wallTypes[w!]!.properties?.isExternal).toBe(true);
  });

  it('nový typ z vrstev; vzor i vrstvy zároveň nebo nic se odmítne', () => {
    const f = fixture();
    const materialId = Object.keys(f.model.materials)[0]!;
    const layers = [{ materialId, thickness: 60, function: 'core' }];
    const [t] = f.run('slabType.create', { slabFunction: 'floor', layers, name: 'Potěr' });
    expect(f.model.slabTypes[t!]).toMatchObject({ name: 'Potěr', mark: 'P3', loadBearing: false });
    for (const p of [{}, { template: 'rc-250', layers }, { layers: [{ ...layers[0], thickness: 0 }] }])
      expect(f.editor.execute('slabType.create', p).ok).toBe(false);
    expect(f.editor.execute('wallType.create', { layers }).ok).toBe(false);
  });

  it('upravit jen kopii: vybrané kusy přejdou na kopii v jednom kroku Zpět, cizí kus se odmítne', () => {
    const f = fixture();
    const d1 = byMark(slabTypes(f), 'D1');
    const [s1, s2] = [slab(f, d1), slab(f, d1)];
    const [copy] = f.run('slabType.duplicate', {
      typeId: d1,
      mark: 'D3',
      ownComposition: true,
      slabIds: [s2],
    });
    expect([s1, s2].map((id) => f.model.elements[id!]!.typeId)).toEqual([d1, copy]);
    expect(f.editor.execute('slabType.duplicate', { typeId: d1, slabIds: [s2] }).ok).toBe(false);
    f.editor.undo();
    expect(f.model.elements[s2]!.typeId).toBe(d1);

    const w1 = f.line({ x: 0, y: 0 }, { x: 4000, y: 0 });
    const from = f.wall(w1).typeId;
    const [wc] = f.run('wallType.duplicate', { typeId: from, wallIds: [w1] });
    expect(f.wall(w1).typeId).toBe(wc);
    // Značka kopie: volná zadaná platí, obsazenou nahradí další volná.
    const mark = (id?: string) => f.model.wallTypes[id!]!.mark;
    expect(mark(f.run('wallType.duplicate', { typeId: from, mark: 'OB2' })[0])).toBe('OB2');
    expect(mark(f.run('wallType.duplicate', { typeId: from, mark: 'OB2' })[0])).toMatch(/^S\d+$/);
    expect(f.editor.execute('wallType.duplicate', { typeId: from, wallIds: [w1] }).ok).toBe(false);

    const r1 = byMark(roofTypes(f), 'R1');
    const id = roof(f, r1);
    const [rc] = f.run('roofType.duplicate', { typeId: r1, mark: 'R4', roofIds: [id] });
    expect(f.model.elements[id]!.typeId).toBe(rc);
    expect(f.model.roofTypes[rc!]!.mark).toBe('R4');
  });

  it('smazání použitého typu jen s náhradou; kusy a typy vikýře dostanou náhradu', () => {
    const f = fixture();
    const [d1, d2] = [byMark(slabTypes(f), 'D1'), byMark(slabTypes(f), 'D2')];
    const s = slab(f, d1);
    expect(f.editor.execute('slabType.delete', { typeId: d1 }).ok).toBe(false);
    expect(f.editor.execute('slabType.delete', { typeId: d1, replacementId: d1 }).ok).toBe(false);
    f.run('slabType.delete', { typeId: d1, replacementId: d2 });
    expect([f.model.elements[s]!.typeId, f.model.slabTypes[d1]]).toEqual([d2, undefined]);

    const [r1, r2] = [byMark(roofTypes(f), 'R1'), byMark(roofTypes(f), 'R2')];
    const id = roof(f, r1);
    expect(f.editor.execute('roofType.delete', { typeId: r1 }).ok).toBe(false);
    f.run('roofType.delete', { typeId: r1, replacementId: r2 });
    expect([f.model.elements[id]!.typeId, f.model.roofTypes[r1]]).toEqual([r2, undefined]);
  });

  it('vyčistit nepoužité: použité zůstanou, bez použití zůstane jeden typ', () => {
    const f = fixture();
    const d2 = byMark(slabTypes(f), 'D2');
    slab(f, d2);
    f.run('slabType.purgeUnused', {});
    expect(Object.keys(f.model.slabTypes)).toEqual([d2]);
    expect(f.editor.execute('slabType.purgeUnused', {}).ok).toBe(false);
    f.run('roofType.purgeUnused', {});
    expect(roofTypes(f)).toHaveLength(1);
  });
});
