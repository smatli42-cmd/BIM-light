// AI scénář k Editoru typů trámů a zábradlí (docs/maketa-editor-typu-ostatni.md 2.4 a 2.5): průřez a hmotnost,
// výchozí zakončení a prvek krovu jen pro nové trámy, kopie pro vybrané kusy, náhrada při mazání. Jen JSON voláními.
import { describe, expect, it } from 'vitest';
import { must, start } from './scenario-helpers.ts';

interface BeamTypeRow {
  id: string;
  mark: string;
  profileLabel: string;
  strengthClass: string | null;
  massPerMetre: number | null;
  role: string | null;
  usage: number;
}
interface BeamRow {
  id: string;
  role: string;
  mark: string;
  startCut: { kind: string };
  endCut: { kind: string };
}
interface RailingTypeRow {
  id: string;
  mark: string;
  topRail: { profile: string; width: number };
  infill: { kind: string; spacing: number };
  used: number;
}

describe('AI scénář: typy trámů a zábradlí stejně jako v Editoru typů', () => {
  it('maketa-editor-typu-ostatni / 2.4: typ trámu s výchozím zakončením platí jen pro nově kreslené', () => {
    const { ai, storeyId } = start();
    const [typeId] = ai.call<string[]>('beamType.create', { template: 'ipe-200' });
    const type = () => must(ai.call<BeamTypeRow[]>('beamType.list').find((t) => t.id === typeId));
    expect(type()).toMatchObject({ strengthClass: 'S235', role: null });
    expect(must(type().massPerMetre ?? undefined)).toBeGreaterThan(20);
    const beam = (y: number) => {
      const ends = { start: { x: 0, y, z: 2600 }, end: { x: 4000, y, z: 2600 } };
      return must(ai.call<string[]>('beam.create', { storeyId, typeId, ...ends })[0]);
    };
    const row = (id: string) => must(ai.call<BeamRow[]>('beam.list').find((b) => b.id === id));
    const before = beam(0);
    const old = row(before);
    ai.call('beamType.update', { typeId, role: 'purlin', endCut: { kind: 'vertical' } });
    const after = beam(1000);
    // Pozice ve výpisu řeziva se s dalším trámem přečísluje, trám sám zůstává.
    expect({ ...row(before), position: 0 }).toEqual({ ...old, position: 0 });
    expect(row(after)).toMatchObject({ role: 'purlin', endCut: { kind: 'vertical' } });
    // Kopie jen pro jeden kus, pak zpátky na původní typ náhradou.
    const [copy] = ai.call<string[]>('beamType.duplicate', { typeId, beamIds: [after] });
    expect([type().usage, row(before).mark === row(after).mark]).toEqual([1, false]);
    ai.call('beamType.delete', { typeId: copy, replacementId: typeId });
    expect(type().usage).toBe(2);
    ai.call('beamType.purgeUnused', {});
    expect(ai.call<BeamTypeRow[]>('beamType.list').map((t) => t.id)).toEqual([typeId]);
  });

  it('maketa-editor-typu-ostatni / 2.5: zábradlí – madlo, výplň, kopie pro vybrané a náhrada', () => {
    const { ai, storeyId } = start();
    const [typeId] = ai.call<string[]>('railingType.create', { from: 'ocel-pruty' });
    const types = () => ai.call<RailingTypeRow[]>('railingType.list');
    const type = (id: string | undefined) => must(types().find((t) => t.id === id));
    ai.call('railingType.setProfile', { typeId, part: 'rail', profile: 'wood-round' });
    ai.call('railingType.update', { typeId, infill: { spacing: 80 }, posts: { mount: 'side', anchor: 150 } });
    expect(type(typeId)).toMatchObject({ topRail: { profile: 'wood-round' }, infill: { spacing: 80 } });
    const railing = (y: number) => {
      const points = [
        { x: 0, y },
        { x: 3000, y },
      ];
      return ai.call<string[]>('railing.create', { storeyId, typeId, segments: [{ kind: 'free', points }] });
    };
    const [first] = railing(0);
    railing(2000);
    const [copy] = ai.call<string[]>('railingType.duplicate', { typeId, railingIds: [first] });
    expect([type(typeId).used, type(copy).used]).toEqual([1, 1]);
    ai.call('railingType.delete', { typeId: copy, replacementId: typeId });
    ai.call('railingType.purgeUnused', {});
    expect(types().map((t) => [t.id, t.used])).toEqual([[typeId, 2]]);
  });
});
