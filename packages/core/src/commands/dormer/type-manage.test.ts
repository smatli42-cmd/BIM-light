// Typy vikýřů v Editoru typů: kopie pro vybrané, náhrada a úklid (docs/maketa-editor-typu-ostatni.md, část 1 a 2.7).
import { describe, expect, it } from 'vitest';
import type { Wall } from '../../wall/types.ts';
import { fixture } from '../../testing/fixture.ts';

const P = 'maketa-editor-typu-ostatni';

function project() {
  const f = fixture();
  const roofType = Object.values(f.model.roofTypes).find((t) => t.mark === 'R1')?.id;
  const rect = { a: { x: 0, y: 0 }, b: { x: 14000, y: 8000 } };
  const [roofId = ''] = f.run('roof.create', {
    ...{ storeyId: f.storeyId, typeId: roofType, rect, shape: 'gable', slope: 45, refOffset: 800 },
  });
  const dormer = (along: number) =>
    f.run('dormer.create', { roofId, edge: 0, along, eaveDistance: 600 })[0] as string;
  const cheek = (id: string) =>
    Object.values(f.model.elements).find(
      (x) => x.generator?.generatorId === id && x.generator.key === 'cheekA',
    ) as Wall;
  return { f, run: f.run, dormer, cheek };
}

describe('typy vikýřů', () => {
  it(`${P} / 1: kopie jen pro vybraný vikýř, náhrada ho přestaví zpátky, úklid nechá použité`, () => {
    const { f, run, dormer, cheek } = project();
    const [a, b] = [dormer(3500), dormer(10000)];
    const typeOf = (id: string) => f.model.dormers[id]!.settings.typeId;
    const from = typeOf(a);
    const wall = cheek(a).typeId;
    const [copy = ''] = run('dormerType.duplicate', { typeId: from, mark: 'V9', dormerIds: [a] });
    expect([typeOf(a), typeOf(b), f.model.dormerTypes[copy]!.mark]).toEqual([copy, from, 'V9']);
    const other = Object.keys(f.model.wallTypes).find((id) => id !== wall)!;
    run('dormerType.update', { typeId: copy, cheekWallTypeId: other });
    expect([cheek(a).typeId, cheek(b).typeId]).toEqual([other, wall]);
    expect(f.editor.execute('dormerType.delete', { typeId: copy }).ok).toBe(false);
    run('dormerType.delete', { typeId: copy, replacementId: from });
    expect([typeOf(a), cheek(a).typeId]).toEqual([from, wall]);
    run('dormerType.duplicate', { typeId: from });
    run('dormerType.purgeUnused', {});
    expect(Object.keys(f.model.dormerTypes)).toEqual([from]);
  });

  it(`${P} / 2.7: popis do výpisu typu vikýře, prázdný popis pole zruší`, () => {
    const { f, run, dormer } = project();
    const id = dormer(3500);
    const typeId = f.model.dormers[id]!.settings.typeId;
    run('dormerType.update', { typeId, description: 'Vikýř koupelny' });
    run('dormerType.update', { typeId, name: 'Pultový' });
    expect(f.model.dormerTypes[typeId]!.description).toBe('Vikýř koupelny');
    run('dormerType.update', { typeId, description: '' });
    expect(f.model.dormerTypes[typeId]).not.toHaveProperty('description');
  });
});
