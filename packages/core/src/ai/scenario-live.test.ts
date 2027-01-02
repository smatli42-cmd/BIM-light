// AI scénář – most naživo M1 (navrh-most-nazivo část 2–4): AI pracuje v otevřeném programu. Stránka spouští
// nástroje sady sezením AI nad živým editorem aplikace (stejný editor jako myš), takže změna je hned v projektu;
// celá úprava podle jedné věty = dávka = jeden krok Zpět „AI: název“. Stránka přijme jen nástroje sady.
import { describe, expect, it } from 'vitest';
import { LIVE_PAGE_TOOLS, LIVE_TOOLS } from '../ai-session/live-tools.ts';
import { LIVE_VIEW_TOOLS } from '../ai-session/live-view-tools.ts';
import { validate } from '../commands/schema.ts';
import { AiSession } from '../ai-session/session.ts';
import { createCoreRegistry } from '../commands/all.ts';
import { Editor } from '../commands/editor.ts';
import { createGlobalId, sequentialIds } from '../ids/index.ts';
import { buildSample } from '../samples/build.ts';
import { STAIR_AI_LIVE } from '../samples/scenes-schodiste-ai.ts';

const P = 'navrh-most-nazivo / M1';

describe(`AI scénář: ${P} – schodiště v otevřeném projektu, jeden krok Zpět`, () => {
  it(`${P}: summary → context → dávka (schodiště + zábradlí) → kontrola → jeden krok „AI: …“`, () => {
    const registry = createCoreRegistry();
    // „Aplikace“: editor otevřeného projektu (ukázka most-nazivo).
    const app = new Editor(buildSample(STAIR_AI_LIVE, sequentialIds()), { registry, newId: createGlobalId });
    const base = app.model;
    const ai = new AiSession(base, { registry, editor: app, stepPrefix: 'AI: ' });
    // Všechno, co AI v programu volá, stránka přijme; app.* jsou nástroje mostu (vybírají stránku, čtou stav).
    for (const t of ai.tools()) expect(LIVE_PAGE_TOOLS.has(t.name)).toBe(true);
    expect(LIVE_TOOLS.every((t) => t.readOnly)).toBe(true);

    const summary = ai.call('project.summary').data as { storeys: { id: string }[] };
    const storeyId = summary.storeys[0]?.id ?? '';
    expect(ai.call('stair.context', { storeyId }).ok).toBe(true);
    expect(ai.call('ai.batch', { action: 'begin', label: 'Schodiště podél levé stěny' }).ok).toBe(true);
    const created = ai.call('stair.createPreset', {
      storeyId,
      shape: 'straight',
      origin: { x: 600, y: 300 },
      width: 1000,
    });
    expect(created.ok).toBe(true);
    const stairId = (created.data as { created: string[] }).created[0] as string;
    // Změna je hned v projektu aplikace (RC 1) – žádné Potvrdit jako v okně AI.
    expect(app.model.stairs[stairId]).toBeTruthy();
    expect(ai.call('railing.createOnStair', { stairId, side: 'right' }).ok).toBe(true);
    expect(ai.call('stair.check', { stairId }).ok).toBe(true);
    const done = ai.call('ai.batch', { action: 'commit' });
    expect(done).toMatchObject({ ok: true, data: { steps: 1 } });
    expect(app.history).toEqual(['AI: Schodiště podél levé stěny']);
    expect(Object.keys(app.model.railings)).toHaveLength(1);
    app.undo();
    expect(app.model).toBe(base);
  });
});

describe(`AI scénář: navrh-most-nazivo / M2 – ověření snímkem`, () => {
  it('navrh-most-nazivo / M2, RC 7: po zápisu snímek (app.capture) a stav; pohled a výběr model nemění', () => {
    // Smyčka AI: zápis → app.view (3D, přiblížit) → app.selection → app.capture → app.state (chyby).
    const names = LIVE_VIEW_TOOLS.map((t) => t.name);
    expect(names).toEqual(['app.capture', 'app.view', 'app.selection', 'app.editor', 'app.osnap']);
    for (const t of LIVE_VIEW_TOOLS) {
      expect(LIVE_PAGE_TOOLS.has(t.name), t.name).toBe(true);
      expect(t.readOnly, t.name).toBe(true);
      for (const ex of t.examples ?? []) expect(validate(t.inputSchema, ex), t.name).toEqual([]);
    }
    const view = LIVE_VIEW_TOOLS.find((t) => t.name === 'app.view');
    expect(validate(view!.inputSchema, { zoomTo: 'nic' })).not.toEqual([]);
    expect(validate(view!.inputSchema, { mode: '4d' })).not.toEqual([]);
  });
});

describe('AI scénář: STAV-odolnost / záznam kroků – program spadl', () => {
  it('STAV-odolnost / záznam kroků 3: po odpojení app.list → app.use → app.log (poslední kroky), jen čtení', () => {
    expect(LIVE_PAGE_TOOLS.has('app.log')).toBe(true);
    const log = LIVE_TOOLS.find((t) => t.name === 'app.log');
    expect(log?.readOnly).toBe(true);
    for (const args of [{}, { steps: 50 }, ...(log?.examples ?? [])])
      expect(validate(log!.inputSchema, args)).toEqual([]);
    expect(validate(log!.inputSchema, { steps: 'vše' })).not.toEqual([]);
  });
});
