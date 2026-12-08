// AI scénář – okno AI v aplikaci, etapa K6 (navrh-schodiste-ai-2 část 6, navrh-schodiste-ai část B2): AI
// pracuje na kopii modelu (sezení AI bez dávky a Zpět), uživatel uvidí náhled (příkazy, n × h × b, nálezy,
// kresba) a Potvrdit přehraje zápisy do editoru aplikace jako jeden krok Zpět; Zahodit nic nezmění.
import { describe, expect, it } from 'vitest';
import { batchPreview } from '../ai-session/preview.ts';
import { replayWrites } from '../ai-session/replay.ts';
import { AiSession } from '../ai-session/session.ts';
import { createCoreRegistry } from '../commands/all.ts';
import { Editor } from '../commands/editor.ts';
import { createGlobalId, sequentialIds } from '../ids/index.ts';
import { buildSample } from '../samples/build.ts';
import { STAIR_AI_HALL_L } from '../samples/scenes-schodiste-ai.ts';

const P = 'navrh-schodiste-ai-2 část 6 / K6';

describe(`AI scénář: ${P} – schodiště do L s podestou, ŽB s obkladem, náhled a Potvrdit`, () => {
  it(`${P}: context → createPreset L → setAssembly obklad → zábradlí → náhled → jeden krok Zpět`, () => {
    const registry = createCoreRegistry();
    const app = new Editor(buildSample(STAIR_AI_HALL_L, sequentialIds()), {
      registry,
      newId: createGlobalId,
    });
    const base = app.model;
    const ai = new AiSession(base, { registry, sessionTools: [] });
    const summary = ai.call('project.summary').data as { storeys: { id: string; name: string }[] };
    const storeyId = summary.storeys[0]?.id ?? '';
    expect(ai.call('stair.context', { storeyId }).ok).toBe(true);
    expect(ai.call('railingType.list').ok).toBe(true);

    const created = ai.call('stair.createPreset', {
      storeyId,
      shape: 'L-landing',
      origin: { x: 300, y: 300 },
      direction: 0,
    });
    expect(created.ok).toBe(true);
    const stairId = (created.data as { created: string[] }).created[0] as string;
    expect(ai.call('stair.setAssembly', { stairId, from: 'zb-deska-obklad' }).ok).toBe(true);
    expect(ai.call('railing.createOnStair', { stairId, side: 'left', dryRun: true }).ok).toBe(true);
    expect(ai.call('railing.createOnStair', { stairId, side: 'left' }).ok).toBe(true);

    // Projekt aplikace se zatím nezměnil; náhled ukáže, co se stane.
    expect(app.model).toBe(base);
    const p = batchPreview(ai, base, registry);
    expect(p.writes.map((w) => w.name)).toEqual([
      'stair.createPreset',
      'stair.setAssembly',
      'railing.createOnStair',
    ]);
    expect(p.stairs[0]?.perFlight).toHaveLength(2);
    expect(p.stairs[0]?.svg).toMatch(/^<svg/);

    // Potvrdit: stejné příkazy, stejná id, jeden krok Zpět.
    const r = replayWrites(app, ai.writes, 'AI: schodiště do L');
    expect(r).toMatchObject({ ok: true, steps: 1 });
    expect(app.model).toEqual(ai.model);
    expect(app.model.stairs[stairId]).toBeTruthy();
    expect(app.history).toEqual(['AI: schodiště do L']);
    app.undo();
    expect(app.model).toBe(base);
  });
});
