// Dotazy, které neměly žádné volání (nález 42-1); že každý dotaz někdo volá, hlídá tools/query-calls.test.mjs.
import { describe, expect, it } from 'vitest';
import { vec } from '../geometry/index.ts';
import { labelTypesOf } from '../label/registry.ts';
import { aiClient } from '../testing/ai-client.ts';
import { kindsScene } from '../testing/kinds-scene.ts';

const R = 'základy 6, 15 (nález 42-1)';

describe(`${R}: dotazy v testech`, () => {
  it(`${R}: knihovna typů stěn, osvětlení místnosti, body počátku a náhled popisky odpoví`, () => {
    const f = kindsScene();
    const ai = aiClient(f.model);
    const wall = Object.values(f.model.elements).find((e) => e.category === 'wall')!;
    expect(ai.call<unknown[]>('wallType.library').length).toBeGreaterThan(0);
    expect(ai.call<unknown[]>('room.daylight', { storeyId: f.storeyId })).toHaveLength(1);
    const faces = ai.call<{ key: string }[]>('surface.faces', { elementId: wall.id });
    const face = faces[0]!.key;
    const origin = ai.call<{ origin: unknown }>('surface.originPoints', { elementId: wall.id, face });
    expect(origin.origin).toBeDefined();
    const type = Object.values(labelTypesOf(f.model.display)).find((t) => t.target === 'wall')!;
    const preview = ai.call('labelType.preview', { typeId: type.id, elementId: wall.id });
    expect(preview).toBeDefined();
  });

  it(`${R}: atypLibrary.entry vrátí uloženou položku; neexistující id je čitelná chyba`, () => {
    const f = kindsScene();
    const [cabinetId] = f.run('cabinet.create', {
      storeyId: f.storeyId,
      point: vec(2000, 4000),
      width: 600,
      height: 800,
      depth: 500,
      doors: 1,
    });
    const ai = aiClient(f.model);
    const itemId = 'zkusebni';
    ai.call('atypLibrary.save', { id: cabinetId, itemId, name: 'Zkušební skříňka' });
    expect(JSON.stringify(ai.call('atypLibrary.entry', { itemId }))).toContain('Zkušební skříňka');
    expect(ai.raw('atypLibrary.entry', { itemId: 'nic' }).error?.code).toBe('not-found');
  });
});
