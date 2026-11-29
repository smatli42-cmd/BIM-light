// AI scénář: domovské podlaží střechy (připomínka uživatele 2026-11-29) – jen JSON voláními nástrojů,
// stejný výsledek jako volba Podlaží v info boxu střechy.
import { describe, expect, it } from 'vitest';
import { must, start } from './scenario-helpers.ts';

interface RoofRow {
  id: string;
  storeyId: string;
  storeyName: string;
  refOffset: number;
  refLevel: number;
}

describe('AI scénář: domovské podlaží střechy', () => {
  it('připomínka 2026-11-29 / podlaží střechy: roof.setStorey posune střechu s podlažím, keepElevation ji nechá ve stejné výšce', () => {
    const c = start();
    const [s2] = c.ai.call<string[]>('storey.create', { name: 'Podkroví', elevation: 3000, height: 2800 });
    const typeId = must(c.ai.call<{ id: string }[]>('roofType.list')[0]).id;
    const [id] = c.ai.call<string[]>('roof.create', {
      storeyId: c.storeyId,
      typeId,
      rect: { a: { x: 0, y: 0 }, b: { x: 8000, y: 6000 } },
      shape: 'hip',
      refOffset: 3000,
    });
    const row = () => must(c.ai.call<RoofRow[]>('roof.list').find((r) => r.id === id));
    expect(row()).toMatchObject({ storeyId: c.storeyId, refOffset: 3000, refLevel: 3000 });
    c.ai.call('roof.setStorey', { roofIds: [id], storeyId: s2 });
    expect(row()).toMatchObject({ storeyId: s2, storeyName: 'Podkroví', refOffset: 3000, refLevel: 6000 });
    c.ai.call('roof.setStorey', { roofIds: [id], storeyId: c.storeyId, keepElevation: true });
    expect(row()).toMatchObject({ storeyId: c.storeyId, refOffset: 6000, refLevel: 6000 });
    expect(c.ai.call<RoofRow[]>('roof.list', { storeyId: s2 })).toEqual([]);
  });
});
