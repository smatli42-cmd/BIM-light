// AI scénář k Editoru typů povrchů, úprav a materiálů (docs/maketa-editor-typu-ostatni.md 2.8–2.10): kopie jen pro
// vybrané místnosti a skladby, vlastní kopie povrchu, náhrada při mazání a úklid nepoužitých. Jen JSON voláními.
import { describe, expect, it } from 'vitest';
import { must, start } from './scenario-helpers.ts';

interface Covering {
  id: string;
  name: string;
  kind: string;
  appearanceId?: string;
}

describe('AI scénář: povrchy, úpravy a materiály stejně jako v Editoru typů', () => {
  it('maketa-editor-typu-ostatni / 2.8 a 2.9: kopie úpravy jen jedné místnosti, povrch s jinou spárou', () => {
    const { ai, storeyId } = start();
    const wallType = must(ai.call<{ id: string }[]>('wallType.list')[0]).id;
    const points = [
      { x: 0, y: 0 },
      { x: 8000, y: 0 },
      { x: 8000, y: 4000 },
      { x: 0, y: 4000 },
    ];
    ai.call('wall.chain', { storeyId, typeId: wallType, points, closed: true });
    ai.call('wall.chain', {
      storeyId,
      typeId: wallType,
      points: [
        { x: 4000, y: 0 },
        { x: 4000, y: 4000 },
      ],
    });
    const room = (x: number) =>
      must(ai.call<string[]>('room.create', { storeyId, point: { x, y: 2000 }, name: `M${x}` })[0]);
    const [left, right] = [room(2000), room(6000)];
    const typeId = 'cov-tiling-300x600';
    for (const roomId of [left, right]) ai.call('covering.assign', { roomId, place: 'walls', typeId });
    const [copy] = ai.call<string[]>('coveringType.duplicate', { typeId, roomIds: [right] });
    // Vlastní povrch kopie: původní úprava si nechá svůj.
    const type = (id: string | undefined) =>
      must(ai.call<Covering[]>('coveringType.list').find((t) => t.id === id));
    ai.call('coveringType.update', { typeId: copy, appearanceId: 'povrch.obklad-600-bily' });
    ai.call('appearance.own', { appearanceId: 'povrch.obklad-600-bily', coveringTypeId: copy });
    const own = must(type(copy).appearanceId);
    ai.call('appearance.update', { appearanceId: own, format: { joint: 5 }, angle: 90 });
    expect(own).not.toBe('povrch.obklad-600-bily');
    expect(type(typeId).appearanceId).not.toBe(own);
    ai.call('coveringType.delete', { typeId: copy, replacementId: typeId });
    ai.call('coveringType.purgeUnused', {});
    expect(ai.call<Covering[]>('coveringType.list').map((t) => t.id)).toEqual([typeId]);
    ai.call('appearance.purgeUnused', {});
    expect(ai.call<{ id: string }[]>('appearance.list').some((a) => a.id === own)).toBe(false);
  });

  it('maketa-editor-typu-ostatni / 2.10: kopie materiálu jen pro jednu skladbu a úklid nepoužitých', () => {
    const { ai } = start();
    interface MaterialRow {
      id: string;
      name: string;
      lambda: number | null;
      usage: { types: number };
    }
    const material = (id: string) => must(ai.call<MaterialRow[]>('material.list').find((x) => x.id === id));
    const masonry = must(ai.call<MaterialRow[]>('material.list').find((x) => x.name === 'Zdivo keramické'));
    const wall = must(
      ai.call<{ id: string; name: string }[]>('wallType.list').find((t) => t.name === 'Zdivo 300'),
    );
    const materialId = masonry.id;
    const copy = must(ai.call<string[]>('material.duplicate', { materialId, typeIds: [wall.id] })[0]);
    ai.call('material.update', { materialId: copy, lambda: 0.2 });
    expect(material(copy)).toMatchObject({ lambda: 0.2, usage: { types: 1 } });
    expect(material(materialId)).toMatchObject({
      lambda: masonry.lambda,
      usage: { types: masonry.usage.types - 1 },
    });
    ai.call('material.delete', { materialId: copy, replacementId: materialId });
    expect(material(materialId).usage.types).toBe(masonry.usage.types);
    const count = () => ai.call<unknown[]>('material.list').length;
    const before = count();
    ai.call('material.purgeUnused', {});
    expect(count()).toBeLessThan(before);
  });
});
