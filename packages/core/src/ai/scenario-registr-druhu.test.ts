// AI scénář – registr druhů prvků (revize 01-10, 06-5, 34-2, 41-2, 06-4): jen JSON voláními podlaží se
// schodištěm, zábradlím, elektro značkou, 2D kresbou a výškovou kótou; kopie podlaží je vezme všechny, skrytí
// v pohledu, dotazy element.* a smazání výběru fungují pro každý druh stejně.
import { describe, expect, it } from 'vitest';
import { must, room, start } from './scenario-helpers.ts';

interface Entry {
  id: string;
  kind: string | null;
  category: string | null;
}
interface Storey {
  id: string;
  name: string;
}
const P = 'revize registr druhů';

/** Podlaží s místností, schodištěm se zábradlím, svítidlem, čarou 2D kresby a výškovou kótou půdorysu. */
function scene() {
  const c = start();
  room(c);
  const [stair, railing] = c.ai.call<string[]>('stair.createPreset', {
    storeyId: c.storeyId,
    shape: 'straight',
    origin: { x: 1000, y: 500 },
    width: 1000,
    railings: 'right',
  });
  const lamp = must(c.ai.call<{ id: string; name: string }[]>('electroType.list')[0]);
  const [electro] = c.ai.call<string[]>('electro.create', {
    typeId: lamp.id,
    storeyId: c.storeyId,
    point: { x: 4500, y: 2000 },
  });
  const [draft] = c.ai.call<string[]>('draft.create', {
    storeyId: c.storeyId,
    shape: { kind: 'line', a: { x: 3000, y: 3000 }, b: { x: 5000, y: 3000 } },
  });
  const [level] = c.ai.call<string[]>('planLevelDim.create', {
    storeyId: c.storeyId,
    point: { x: 4500, y: 1000 },
  });
  return {
    ...c,
    stair: must(stair),
    railing: must(railing),
    electro: must(electro),
    draft: must(draft),
    level: must(level),
  };
}

describe(`AI scénář: ${P}`, () => {
  it('revize 06-5 / kopie podlaží vezme i schodiště, zábradlí, elektro, 2D kresbu a výškovou kótu', () => {
    const c = scene();
    c.ai.call('storey.duplicate', { storeyId: c.storeyId, name: '2.NP' });
    const copy = must(c.ai.call<Storey[]>('storey.list').find((s) => s.name === '2.NP')).id;
    const count = (query: string) => c.ai.call<unknown[]>(query, { storeyId: copy }).length;
    expect(count('stair.list')).toBe(1);
    expect(count('electro.list')).toBe(1);
    expect(count('draft.list')).toBe(1);
    expect(count('planLevelDim.list')).toBe(1);
    const found = c.ai.call<{ others: Record<string, string[]> }>('element.find', {
      categories: ['stair', 'railing'],
      storeyIds: [copy],
    });
    expect(found.others.stair).toHaveLength(1);
    expect(found.others.railing).toHaveLength(1);
  });

  it('revize 34-2 / skrytí v pohledu platí pro schodiště, zábradlí, elektro i 2D kresbu; dotaz vrátí druh', () => {
    const c = scene();
    const ids = [c.stair, c.railing, c.electro, c.draft];
    c.ai.call('view.hideElements', { viewId: c.viewId, elementIds: ids });
    const hidden = c.ai.call<{ elements: Entry[] }>('view.hidden', { viewId: c.viewId }).elements;
    expect(hidden.map((e) => e.kind)).toEqual(['stair', 'railing', 'electro', 'draft']);
    c.ai.call('view.unhideElements', { viewId: c.viewId, elementIds: ids });
    expect(c.ai.call<{ elements: Entry[] }>('view.hidden', { viewId: c.viewId }).elements).toEqual([]);
  });

  it('revize 41-2 / element.info, element.graphics a element.find odpoví i pro schodiště a elektro', () => {
    const c = scene();
    const info = c.ai.call<{ kind: string; elementKind: string; name: string }>('element.info', {
      elementId: c.stair,
    });
    expect(info).toMatchObject({ kind: 'other', elementKind: 'stair', name: 'Schodiště' });
    for (const elementId of [c.stair, c.railing, c.electro, c.draft, c.level]) {
      const g = c.ai.call<{ effect: { visible: boolean } }>('element.graphics', {
        elementId,
        viewId: c.viewId,
      });
      expect(typeof g.effect.visible, elementId).toBe('boolean');
    }
    const all = c.ai.call<{ others: Record<string, string[]> }>('element.find', { storeyIds: [c.storeyId] });
    expect(all.others.electro).toEqual([c.electro]);
    expect(all.others.planLevelDim).toEqual([c.level]);
  });

  it('revize 06-4 / selection.delete bere stejné klíče jako přesun: smaže i elektro a výškovou kótu', () => {
    const c = scene();
    c.ai.call('selection.move', {
      electroIds: [c.electro],
      planLevelDimIds: [c.level],
      vector: { x: 200, y: 0 },
    });
    c.ai.call('selection.delete', {
      electroIds: [c.electro],
      planLevelDimIds: [c.level],
      railingIds: [c.railing],
      stairIds: [c.stair],
      draftIds: [c.draft],
    });
    const none = (query: string) => expect(c.ai.call<unknown[]>(query, { storeyId: c.storeyId })).toEqual([]);
    ['stair.list', 'electro.list', 'draft.list', 'planLevelDim.list'].forEach(none);
    const r = c.ai.raw('selection.delete', { electroIds: [c.electro] });
    expect(r.error?.code).toBe('not-found');
  });
});
