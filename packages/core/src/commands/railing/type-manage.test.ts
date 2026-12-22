// Typy zábradlí: vzor, popis, kopie pro vybrané kusy, náhrada a úklid (maketa-editor-typu-ostatni, 1 a 2.5).
import { describe, expect, it } from 'vitest';
import { beamProject } from '../../testing/beam-fixture.ts';

function project() {
  const f = beamProject();
  const railing = (typeId?: string) =>
    f.run('railing.create', {
      storeyId: f.storeyId,
      segments: [
        {
          kind: 'free',
          points: [
            { x: 0, y: 0 },
            { x: 3000, y: 0 },
          ],
        },
      ],
      ...(typeId && { typeId }),
    })[0] as string;
  const types = () => Object.values(f.ed.model.railingTypes);
  return { ...f, railing, types };
}

describe('typy zábradlí', () => {
  it('maketa-editor-typu-ostatni / 1: kopie pro vybrané, náhrada při mazání a vyčištění', () => {
    const f = project();
    const [a, b] = [f.railing(), f.railing()];
    const from = f.ed.model.railings[a]!.typeId;
    const [copy = ''] = f.run('railingType.duplicate', { typeId: from, mark: 'Z9', railingIds: [a] });
    expect([f.ed.model.railings[a]!.typeId, f.ed.model.railings[b]!.typeId]).toEqual([copy, from]);
    expect(f.ed.execute('railingType.delete', { typeId: copy }).ok).toBe(false);
    f.run('railingType.delete', { typeId: copy, replacementId: from });
    expect(f.ed.model.railings[a]!.typeId).toBe(from);
    f.run('railingType.purgeUnused', {});
    expect(f.types().map((t) => t.id)).toEqual([from]);
  });

  it('maketa-editor-typu-ostatni / 1: nový ze vzoru funguje i po vyčištění vzoru z projektu', () => {
    const f = project();
    f.railing();
    f.run('railingType.purgeUnused', {});
    const [glass = ''] = f.run('railingType.create', { from: 'sklo' });
    expect(f.ed.model.railingTypes[glass]).toMatchObject({
      name: 'Sklo s madlem',
      infill: { kind: 'glass' },
    });
  });

  it('maketa-editor-typu-ostatni / 2.5: popis do výpisu, prázdný popis pole zruší', () => {
    const f = project();
    const id = f.railing();
    const typeId = f.ed.model.railings[id]!.typeId;
    const type = () => f.ed.model.railingTypes[typeId]!;
    f.run('railingType.update', { typeId, description: 'Zábradlí schodiště' });
    expect(type().description).toBe('Zábradlí schodiště');
    f.run('railingType.update', { typeId, mark: 'Z5' });
    expect(type()).toMatchObject({ mark: 'Z5', description: 'Zábradlí schodiště' });
    f.run('railingType.update', { typeId, description: '' });
    expect(type()).not.toHaveProperty('description');
  });
});
