// AI scénář – Vybrat vše (dotaz selection.box bez rámečku, totéž co Ctrl+A): jen prvky podlaží pohledu, u domu
// s více podlažími bez značek řezů (návrhy 12-30 A19 a výběr z B2).
import { describe, expect, it } from 'vitest';
import { must, room, start } from './scenario-helpers.ts';

type Ids = Record<string, string[] | undefined>;
interface Named {
  id: string;
  name: string;
}

const SECTION = {
  points: [
    { x: 2500, y: -1000 },
    { x: 2500, y: 9000 },
  ],
};

/** Podlaží se schodištěm a zábradlím, nad ním podlaží s vlastní stěnou. */
function house() {
  const c = start();
  room(c);
  const [stair, railing] = c.ai.call<string[]>('stair.createPreset', {
    storeyId: c.storeyId,
    shape: 'straight',
    origin: { x: 1000, y: 500 },
    width: 1000,
    railings: 'right',
  });
  const [section] = c.ai.call<string[]>('section.create', SECTION);
  const all = (viewId: string) => c.ai.call<{ selection: Ids }>('selection.box', { viewId }).selection;
  return { ...c, stair: must(stair), railing: must(railing), section: must(section), all };
}

describe('AI scénář: návrhy 12-30 / A19 a výběr z B2', () => {
  it('návrhy 12-30 / A19: schodiště z podlaží pod ním ve výběru není, vlastní prvky podlaží ano', () => {
    const c = house();
    expect(c.all(c.viewId)).toMatchObject({ stairIds: [c.stair], railingIds: [c.railing] });
    c.ai.call('storey.duplicate', { storeyId: c.storeyId, name: '2.NP' });
    const up = must(c.ai.call<Named[]>('storey.list').find((s) => s.name === '2.NP')).id;
    const view = must(
      Object.values(c.ai.model().views).find((v) => v.storeyId === up && v.kind === undefined),
    ).id;
    const own = c.all(view);
    expect(own.stairIds).toHaveLength(1);
    expect(own.stairIds).not.toContain(c.stair);
    expect(own.railingIds).not.toContain(c.railing);
    expect(own.wallIds).toHaveLength(4);
    // Rámeček dál bere, co je vidět, i schodiště zdola.
    const box = { viewId: view, a: { x: -9000, y: -9000 }, b: { x: 20000, y: 20000 } };
    expect(c.ai.call<{ selection: Ids }>('selection.box', box).selection.stairIds).toContain(c.stair);
  });

  it('návrhy 12-30 / výběr z B2: značku řezu bere jen dům s jedním podlažím', () => {
    const c = house();
    expect(c.all(c.viewId).sectionIds).toContain(c.section);
    c.ai.call('storey.duplicate', { storeyId: c.storeyId, name: '2.NP' });
    expect(c.all(c.viewId).sectionIds).toBeUndefined();
  });
});
