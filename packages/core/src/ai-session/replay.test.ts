import { describe, expect, it } from 'vitest';
import { createCoreRegistry } from '../commands/all.ts';
import { Editor } from '../commands/editor.ts';
import { createGlobalId } from '../ids/global-id.ts';
import { sequentialIds } from '../ids/index.ts';
import { buildSample } from '../samples/build.ts';
import { STAIR_AI_HALL } from '../samples/scenes-schodiste-ai.ts';
import { apiToolDefs } from './api-tools.ts';
import { batchPreview } from './preview.ts';
import { replayWrites } from './replay.ts';
import { AiSession } from './session.ts';

const P = 'navrh-schodiste-ai část B2 / K6';

const STRAIGHT = [
  {
    kind: 'flight',
    left: [
      { x: 0, y: 300 },
      { x: 0, y: 4900 },
    ],
    right: [
      { x: 1000, y: 300 },
      { x: 1000, y: 4900 },
    ],
  },
];

/** Editor „aplikace“ a sezení AI nad kopií jeho modelu (jako okno AI v aplikaci). */
function setup() {
  const registry = createCoreRegistry();
  const app = new Editor(buildSample(STAIR_AI_HALL, sequentialIds()), {
    registry,
    newId: () => createGlobalId(),
  });
  const base = app.model;
  const ai = new AiSession(base, { registry, sessionTools: [] });
  const storeyId = (ai.call('project.summary').data as { storeys: { id: string }[] }).storeys[0]?.id ?? '';
  return { registry, app, base, ai, storeyId };
}

function stairWithRailing(ai: AiSession, storeyId: string) {
  const id = (ai.call('stair.create', { storeyId, footprint: STRAIGHT }).data as { created: string[] })
    .created[0] as string;
  ai.call('railing.createOnStair', { stairId: id, side: 'right' });
  return id;
}

describe(`${P}: záznam zápisů sezení`, () => {
  it(`${P}: zaznamenají se jen zápisy, které změnily model (ne nanečisto, ne chybné)`, () => {
    const { ai, storeyId } = setup();
    ai.call('stair.create', { storeyId, footprint: STRAIGHT, dryRun: true });
    ai.call('stair.delete', { stairIds: ['neni'] });
    const id = stairWithRailing(ai, storeyId);
    expect(ai.writes.map((w) => w.name)).toEqual(['stair.create', 'railing.createOnStair']);
    expect(ai.writes[0]?.ids).toContain(id);
    expect('dryRun' in (ai.writes[0]?.params ?? {})).toBe(false);
  });

  it(`${P}: okno AI nemá nástroje dávky ani Zpět – dávku drží samo`, () => {
    const { ai } = setup();
    expect(ai.tools().some((t) => t.name === 'ai.batch' || t.name === 'history.undo')).toBe(false);
    expect(ai.call('ai.batch', { action: 'begin' }).error?.code).toBe('unknown-tool');
  });

  it(`${P}: v mostu K0 Zpět a zahozená dávka záznam zkrátí`, () => {
    const newId = sequentialIds();
    const ai = new AiSession(buildSample(STAIR_AI_HALL, newId), { newId });
    const storeyId = (ai.call('project.summary').data as { storeys: { id: string }[] }).storeys[0]?.id ?? '';
    ai.call('stair.create', { storeyId, footprint: STRAIGHT });
    ai.call('ai.batch', { action: 'begin' });
    ai.call('stair.create', { storeyId, footprint: STRAIGHT });
    ai.call('ai.batch', { action: 'rollback' });
    expect(ai.writes).toHaveLength(1);
    ai.call('history.undo');
    expect(ai.writes).toHaveLength(0);
  });
});

describe(`${P}: Potvrdit = přehrání příkazy registru jako jeden krok Zpět`, () => {
  it(`${P}: výsledek je přesně model náhledu a Zpět ho vrátí celý`, () => {
    const { app, base, ai, storeyId } = setup();
    stairWithRailing(ai, storeyId);
    const r = replayWrites(app, ai.writes, 'AI: schodiště');
    expect(r.ok).toBe(true);
    expect(app.model).toEqual(ai.model);
    expect(app.history.at(-1)).toBe('AI: schodiště');
    app.undo();
    expect(app.model).toBe(base);
  });

  it(`${P}: když příkaz při přehrání selže, model aplikace zůstane beze změny`, () => {
    const { app, base, ai, storeyId } = setup();
    const id = stairWithRailing(ai, storeyId);
    const broken = ai.writes.map((w) =>
      w.name === 'railing.createOnStair' ? { ...w, params: { stairId: 'x' } } : w,
    );
    const r = replayWrites(app, broken, 'AI');
    expect(r.ok).toBe(false);
    expect(app.model).toBe(base);
    expect(app.canUndo).toBe(false);
    expect(Object.keys(ai.model.stairs)).toContain(id);
  });

  it(`${P}: výjimka uprostřed přehrání vrátí editor před dávku (kontrola K6a)`, () => {
    const { app, base, ai, storeyId } = setup();
    stairWithRailing(ai, storeyId);
    const run = app.execute.bind(app);
    let n = 0;
    app.execute = ((name: string, params: unknown) => {
      if (++n === 2) throw new Error('vnitřní chyba');
      return run(name, params);
    }) as typeof app.execute;
    expect(() => replayWrites(app, ai.writes, 'AI')).toThrow('vnitřní chyba');
    expect(app.model).toBe(base);
    expect(app.canUndo).toBe(false);
  });

  it(`${P}: prázdná dávka nevytvoří krok Zpět`, () => {
    const { app } = setup();
    expect(replayWrites(app, [], 'AI')).toMatchObject({ ok: true, steps: 0 });
    expect(app.canUndo).toBe(false);
  });
});

describe(`${P}: náhled dávky`, () => {
  it(`${P}: seznam příkazů česky, počty změn, schodiště n × h × b, nálezy a kresba půdorysu`, () => {
    const { registry, base, ai, storeyId } = setup();
    stairWithRailing(ai, storeyId);
    const p = batchPreview(ai, base, registry);
    expect(p.empty).toBe(false);
    expect(p.writes.map((w) => w.name)).toEqual(['stair.create', 'railing.createOnStair']);
    expect(p.writes[0]?.label).toBe(registry.get('stair.create')?.label);
    expect(p.counts.added).toBeGreaterThanOrEqual(2);
    expect(p.stairs).toHaveLength(1);
    expect(p.stairs[0]?.label).toMatch(/×/);
    expect(p.stairs[0]?.svg).toMatch(/^<svg/);
    expect(p.findings.open).toBe(p.stairs[0]?.findings.length);
  });

  it(`${P}: bez zápisů je náhled prázdný`, () => {
    const { registry, base, ai } = setup();
    expect(batchPreview(ai, base, registry)).toMatchObject({ empty: true, stairs: [] });
  });
});

describe(`${P}: nástroje pro API Claude – sdílené s mostem K0`, () => {
  it(`${P}: jména bez tečky, schéma s objektem na vrcholu, popis s příklady`, () => {
    const { ai } = setup();
    for (const d of apiToolDefs(ai.tools())) {
      expect(d.name).toMatch(/^[a-zA-Z0-9_-]{1,64}$/);
      expect(d.input_schema['type']).toBe('object');
      expect(d.input_schema['oneOf'] ?? d.input_schema['anyOf'] ?? d.input_schema['allOf']).toBeUndefined();
      expect(d.description).toMatch(/Příklady/);
    }
  });
});
