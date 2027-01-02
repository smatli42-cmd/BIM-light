// AI scénář – složit zpět na vikýř (docs/navrh-podkrovi-detaily.md 4): AI vikýř odpojí, složí ho z vybraného dílu, přečte
// stejné míry a na chybějící díl dostane vysvětlení.
import { describe, expect, it } from 'vitest';
import type { ComposePlan } from '../commands/dormer/compose-plan.ts';
import { sequentialIds } from '../ids/index.ts';
import { buildSample } from '../samples/build.ts';
import { DORMER_DEVIATIONS_SCENE } from '../samples/scenes-slozit-odchylky.ts';
import { aiClient } from '../testing/ai-client.ts';
import { must, start } from './scenario-helpers.ts';

const P = 'navrh-podkrovi-detaily 4';
interface Row {
  id: string;
  settings: Record<string, unknown>;
  parts: Record<string, string>;
  locked: string[];
}

describe(`AI scénář: ${P}`, () => {
  it(`${P}: odpojit, složit zpět se stejnými mírami, chybějící střechu pojmenuje`, () => {
    const c = start();
    const typeId = must(
      c.ai.call<{ id: string; mark: string }[]>('roofType.list').find((t) => t.mark === 'R1'),
    ).id;
    const [roofId] = c.ai.call<string[]>('roof.create', {
      ...{ storeyId: c.storeyId, typeId, shape: 'gable', slope: 35, refOffset: 1000 },
      rect: { a: { x: 0, y: 0 }, b: { x: 12000, y: 10000 } },
    });
    const point = { x: 6000, y: 1500 };
    const [dormerId] = c.ai.call<string[]>('dormer.create', {
      roofId,
      point,
      width: 2600,
      frontHeight: 1500,
    });
    const row = () => must(c.ai.call<Row[]>('dormer.list', { roofId })[0]);
    const before = row();
    c.ai.call('dormer.detach', { dormerIds: [dormerId] });
    expect(c.ai.call<Row[]>('dormer.list', { roofId })).toEqual([]);
    c.ai.call('dormer.compose', { elementId: before.parts['front'] });
    expect(row().settings).toEqual(before.settings);
    expect(row().parts).toEqual(before.parts);
    expect(row().locked).toEqual([]);
    c.ai.call('dormer.detach', { dormerIds: [row().id] });
    c.ai.call('selection.delete', { roofIds: [before.parts['roof']] });
    const r = c.ai.raw('dormer.compose', { elementId: before.parts['front'] });
    expect(JSON.stringify(r)).toContain('Chybí střecha vikýře');
  });

  it('složit s odchylkami 7: první volání vrátí seznam odchylek, druhé s potvrzením složí, Zpět vrátí', () => {
    const ai = aiClient(buildSample(DORMER_DEVIATIONS_SCENE, sequentialIds()));
    const walls = Object.values(ai.model().elements).filter((e) => e.category === 'wall');
    // Čelo vikýře šířky 3 600 stojí 120 mm před severním okapem.
    const front = must(walls.find((w) => w.path.start.y === 19120 && w.path.end.y === 19120)).id;
    const first = JSON.stringify(ai.raw('dormer.compose', { elementId: front }));
    expect(first).toContain('Levá bočnice: délka 3899 mm, po složení 3960.9 mm (rozdíl 61.9 mm)');
    expect(ai.call<Row[]>('dormer.list', {})).toEqual([]);
    expect(ai.call<ComposePlan>('dormer.composePlan', { elementId: front }).state).toBe('confirm');
    ai.call('dormer.compose', { elementId: front, confirm: true });
    expect(must(ai.call<Row[]>('dormer.list', {})[0])).toMatchObject({
      settings: { width: 3600, eaveDistance: -120 },
      locked: [],
    });
  });
});
