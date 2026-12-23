// AI scénář k Editoru typů schodišť a vikýřů (docs/maketa-editor-typu-ostatni.md 2.6 a 2.7): díly schodiště, kopie
// pro vybrané kusy, náhrada při mazání, typy stěn a střechy vikýře. Jen JSON voláními.
import { describe, expect, it } from 'vitest';
import { must, start } from './scenario-helpers.ts';

interface StairTypeRow {
  id: string;
  mark: string;
  structure: string;
  description?: string;
  assembly?: { parts: { id: string; kind: string; thickness?: number }[] } | null;
  used: number;
}
interface DormerTypeRow {
  id: string;
  mark: string;
  frontWallType: { id: string };
  cheekWallType: { id: string };
  roofTypeId: string | null;
  description: string | null;
  used: number;
}

describe('AI scénář: typy schodišť a vikýřů stejně jako v Editoru typů', () => {
  it('maketa-editor-typu-ostatni / 2.6: konstrukce, rozklad na díly, pořadí, kopie pro jedno schodiště', () => {
    const { ai, storeyId } = start();
    const [typeId] = ai.call<string[]>('stairType.create', { name: 'Zkouška' });
    const types = () => ai.call<StairTypeRow[]>('stairType.list');
    const type = (id = typeId) => must(types().find((t) => t.id === id));
    ai.call('stairType.setStructure', { typeId, structure: 'carriage' });
    expect(type().structure).toBe('carriage');
    ai.call('stairType.splitParts', { typeId });
    const parts = () => must(type().assembly ?? undefined).parts;
    expect(parts().map((p) => p.kind)).toEqual(expect.arrayContaining(['stringer', 'tread']));
    const tread = must(parts().find((p) => p.kind === 'tread'));
    ai.call('stairType.setPart', { typeId, part: tread.id, thickness: 45 });
    expect(parts().find((p) => p.id === tread.id)?.thickness).toBe(45);
    const stringer = must(parts().find((p) => p.kind === 'stringer'));
    ai.call('stairType.copyPart', { typeId, part: stringer.id });
    expect(parts().filter((p) => p.kind === 'stringer')).toHaveLength(2);
    ai.call('stairType.update', { typeId, description: 'Schodiště na terasu' });
    const stair = (x: number) =>
      must(
        ai.call<string[]>('stair.createPreset', {
          ...{ storeyId, typeId, shape: 'straight', width: 1000 },
          origin: { x, y: 500 },
        })[0],
      );
    const [first] = [stair(1000), stair(4000)];
    const [copy] = ai.call<string[]>('stairType.duplicate', { typeId, stairIds: [first] });
    expect([type().used, type(copy).used, type(copy).description]).toEqual([1, 1, 'Schodiště na terasu']);
    ai.call('stairType.delete', { typeId: copy, replacementId: typeId });
    ai.call('stairType.purgeUnused', {});
    expect(types().map((t) => [t.id, t.used])).toEqual([[typeId, 2]]);
  });

  it('maketa-editor-typu-ostatni / 2.7: vikýř – jiná stěna čela, vlastní střecha, kopie a náhrada', () => {
    const { ai, storeyId } = start();
    const roofTypes = ai.call<{ id: string }[]>('roofType.list');
    const [roofId] = ai.call<string[]>('roof.create', {
      ...{ storeyId, typeId: roofTypes[0]?.id, shape: 'gable', slope: 45, refOffset: 800 },
      rect: { a: { x: 0, y: 0 }, b: { x: 12000, y: 9000 } },
    });
    const [typeId] = ai.call<string[]>('dormerType.create', { name: 'Pultový' });
    const types = () => ai.call<DormerTypeRow[]>('dormerType.list');
    const type = (id = typeId) => must(types().find((t) => t.id === id));
    const dormer = (along: number) =>
      must(
        ai.call<string[]>('dormer.create', {
          roofId,
          typeId,
          edge: 0,
          along,
          eaveDistance: 900,
          width: 2000,
        })[0],
      );
    const [first] = [dormer(3000), dormer(8000)];
    const { frontWallType } = type();
    const [wall] = ai.call<string[]>('wallType.duplicate', { typeId: frontWallType.id });
    const patch = { frontWallTypeId: wall, roofTypeId: roofTypes[1]?.id, description: 'Vikýř do ulice' };
    const [copy] = ai.call<string[]>('dormerType.duplicate', { typeId, dormerIds: [first] });
    ai.call('dormerType.update', { typeId: copy, ...patch });
    expect(type(copy)).toMatchObject({
      ...{ used: 1, roofTypeId: patch.roofTypeId, description: patch.description },
      ...{ frontWallType: { id: wall }, cheekWallType: { id: frontWallType.id } },
    });
    expect(type()).toMatchObject({ used: 1, roofTypeId: null, frontWallType: { id: frontWallType.id } });
    ai.call('dormerType.delete', { typeId: copy, replacementId: typeId });
    expect(types().map((t) => [t.id, t.used])).toEqual([[typeId, 2]]);
  });
});
