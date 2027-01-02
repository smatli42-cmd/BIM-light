import { describe, expect, it } from 'vitest';
import { createCoreRegistry } from '../commands/all.ts';
import { Editor } from '../commands/editor.ts';
import { createEmptyProject } from '../model/create.ts';
import { sequentialIds } from '../ids/index.ts';
import { buildSample } from '../samples/build.ts';
import { STAIR_AI_HALL } from '../samples/scenes-schodiste-ai.ts';
import {
  isLiveOrigin,
  LIVE_HOST,
  LIVE_ORIGINS,
  LIVE_PORTS,
  LIVE_PROTOCOL_VERSION,
  LIVE_RELOAD_TOOL,
  parseBridgeMessage,
  parsePageMessage,
} from './live-protocol.ts';
import { LIVE_PAGE_TOOLS, LIVE_TOOLS } from './live-tools.ts';
import { AiSession } from './session.ts';

const P = 'navrh-most-nazivo';

describe(`${P} / část 4 – protokol a bezpečnost`, () => {
  it(`${P} / bezpečnost: jen localhost, 20 portů (nejdřív pět známých starší stránce), známé adresy stránky`, () => {
    expect(LIVE_HOST).toBe('127.0.0.1');
    expect(LIVE_PORTS).toHaveLength(20);
    expect(LIVE_PORTS.slice(0, 5)).toEqual([17321, 17322, 17323, 17324, 17325]);
    expect(LIVE_PORTS.at(-1)).toBe(17340);
    expect(LIVE_ORIGINS).toContain('https://smatli42-cmd.github.io');
    expect(LIVE_ORIGINS).toContain('http://localhost:5173');
    expect(isLiveOrigin('https://smatli42-cmd.github.io')).toBe(true);
    // Cizí web, podvržená podobná adresa, cesta navíc i chybějící hlavička se odmítnou.
    for (const bad of ['https://evil.example', 'https://smatli42-cmd.github.io.evil.example', 'null', ''])
      expect(isLiveOrigin(bad)).toBe(false);
    expect(isLiveOrigin(undefined)).toBe(false);
    expect(isLiveOrigin('https://smatli42-cmd.github.io/BIM-light/')).toBe(false);
  });

  it(`${P} / protokol: hello, status, reply se kontrolují tvarem`, () => {
    const hello = {
      type: 'hello',
      protocol: 1,
      appVersion: 'web',
      schemaVersion: 78,
      projectName: 'Dům',
      url: 'http://localhost:5173/BIM-light/',
      busy: false,
    };
    expect(parsePageMessage(JSON.stringify(hello))).toEqual(hello);
    expect(parsePageMessage(JSON.stringify({ ...hello, busy: 'ne' }))).toBeNull();
    expect(parsePageMessage(JSON.stringify({ type: 'status', projectName: 'X', busy: true }))).toBeTruthy();
    expect(parsePageMessage(JSON.stringify({ type: 'reply', id: 1, ok: true, data: 5 }))).toBeTruthy();
    // Chyba bez kódu a zprávy, neznámý typ, pole a nesmysl se zahodí.
    expect(parsePageMessage(JSON.stringify({ type: 'reply', id: 1, ok: false }))).toBeNull();
    expect(parsePageMessage(JSON.stringify({ type: 'eval', code: 'x' }))).toBeNull();
    expect(parsePageMessage('[1]')).toBeNull();
    expect(parsePageMessage('{nesmysl')).toBeNull();
  });

  it(`${P} / protokol: zprávy mostu – welcome (i se složkou a časem spuštění), refuse, call s objektem args`, () => {
    expect(
      parseBridgeMessage('{"type":"welcome","protocol":1,"client":"claude-code","port":17321}'),
    ).toBeTruthy();
    expect(parseBridgeMessage('{"type":"refuse","message":"jiná verze"}')).toBeTruthy();
    // Složka a čas spuštění mostu (výběr mostu): nepovinné, ale když jsou, musí to být text.
    const welcome = { type: 'welcome', protocol: 1, client: 'claude-code', port: 17322 };
    const named = { ...welcome, folder: 'BIM-light', startedAt: '2026-12-09T09:42:00.000Z' };
    expect(parseBridgeMessage(JSON.stringify(named))).toMatchObject({ folder: 'BIM-light' });
    expect(parseBridgeMessage(JSON.stringify({ ...welcome, folder: 7 }))).toBeNull();
    expect(parseBridgeMessage(JSON.stringify({ ...welcome, startedAt: null }))).toBeNull();
    expect(parseBridgeMessage('{"type":"call","id":3,"tool":"stair.get","args":{}}')).toBeTruthy();
  });

  it(`${P} / výběr mostu: welcome s „volá vás“ (calling) – nepovinné ano / ne, protokol beze změny`, () => {
    const welcome = { type: 'welcome', protocol: 1, client: 'claude-code', port: 17322 };
    expect(parseBridgeMessage(JSON.stringify({ ...welcome, calling: true }))).toMatchObject({
      calling: true,
    });
    expect(parseBridgeMessage(JSON.stringify({ ...welcome, calling: false }))).toMatchObject({
      calling: false,
    });
    // Starší most pole neposílá = nevolá.
    expect(parseBridgeMessage(JSON.stringify(welcome))).not.toHaveProperty('calling');
    expect(parseBridgeMessage(JSON.stringify({ ...welcome, calling: 'ano' }))).toBeNull();
    expect(LIVE_PROTOCOL_VERSION).toBe(1);
    expect(parseBridgeMessage('{"type":"call","id":3,"tool":"stair.get","args":[]}')).toBeNull();
    expect(parseBridgeMessage('{"type":"call","id":"3","tool":"stair.get","args":{}}')).toBeNull();
  });

  it(`${P} / soubor vs. program: projectId v hello / status je nepovinný text; app.reload není v sadě pro AI`, () => {
    const hello = {
      type: 'hello',
      protocol: 1,
      appVersion: 'w',
      schemaVersion: 1,
      projectName: 'D',
      url: 'u',
      busy: false,
    };
    expect(parsePageMessage(JSON.stringify({ ...hello, projectId: 'g1' }))).toMatchObject({
      projectId: 'g1',
    });
    expect(parsePageMessage(JSON.stringify({ ...hello, projectId: 5 }))).toBeNull();
    const status = { type: 'status', projectName: 'X', projectId: 'g1', busy: false };
    expect(parsePageMessage(JSON.stringify(status))).toMatchObject({ projectId: 'g1' });
    // Protokol zůstává 1: starší stránka app.reload nezná a odpoví unknown-tool (most pak poradí Soubor › Otevřít).
    expect(LIVE_PROTOCOL_VERSION).toBe(1);
    expect(LIVE_PAGE_TOOLS.has(LIVE_RELOAD_TOOL)).toBe(false);
    expect(LIVE_TOOLS.some((t) => t.name === LIVE_RELOAD_TOOL)).toBe(false);
  });

  it(`${P} / část 3: nástroje app.* mají popis a příklady; stránka přijme jen sadu`, () => {
    expect(LIVE_TOOLS.map((t) => t.name)).toEqual([
      'app.list',
      'app.use',
      'app.state',
      'app.log',
      'app.capture',
      'app.view',
      'app.selection',
      'app.editor',
      'app.osnap',
    ]);
    for (const t of LIVE_TOOLS) expect(t.examples?.length).toBeGreaterThan(0);
    expect(LIVE_PAGE_TOOLS.has('stair.create')).toBe(true);
    expect(LIVE_PAGE_TOOLS.has('ai.batch')).toBe(true);
    expect(LIVE_PAGE_TOOLS.has('app.state')).toBe(true);
    // M2: snímek, pohled a výběr obsluhuje stránka; model nemění (readOnly).
    for (const n of ['app.capture', 'app.view', 'app.selection', 'app.editor', 'app.osnap'])
      expect(LIVE_PAGE_TOOLS.has(n)).toBe(true);
    expect(LIVE_TOOLS.every((t) => t.readOnly)).toBe(true);
    // Nástroje souborů a nástroje mimo sadu stránka nepřijme.
    for (const n of ['project.open', 'project.save', 'clipboard.saveFile', 'wall.create', 'app.use'])
      expect(LIVE_PAGE_TOOLS.has(n)).toBe(false);
  });
});

describe(`${P} / část 4 – sezení nad živým editorem`, () => {
  const setup = () => {
    const registry = createCoreRegistry();
    const editor = new Editor(buildSample(STAIR_AI_HALL, sequentialIds()), {
      registry,
      newId: sequentialIds(7),
    });
    const ai = new AiSession(editor.model, { registry, editor, stepPrefix: 'AI: ' });
    const storeyId = Object.values(editor.model.storeys)[0]?.id ?? '';
    return { editor, ai, storeyId };
  };
  const preset = (storeyId: string) => ({
    storeyId,
    shape: 'straight',
    origin: { x: 600, y: 300 },
    width: 1000,
  });

  it(`${P} / RC 1: zápis mimo dávku = krok „AI: …“ v historii editoru aplikace`, () => {
    const { editor, ai, storeyId } = setup();
    const r = ai.call('stair.createPreset', preset(storeyId));
    expect(r.ok).toBe(true);
    expect(Object.keys(editor.model.stairs)).toHaveLength(1);
    expect(editor.history.at(-1)).toMatch(/^AI: /);
    // Nanečisto nezanechá krok.
    const steps = editor.history.length;
    expect(ai.call('stair.createPreset', { ...preset(storeyId), dryRun: true }).ok).toBe(true);
    expect(editor.history).toHaveLength(steps);
  });

  it(`${P} / RC 1, 6: dávka = jeden krok „AI: název“; přerušení vrátí model před dávku`, () => {
    const { editor, ai, storeyId } = setup();
    const before = editor.model;
    ai.call('ai.batch', { action: 'begin', label: 'Schodiště do haly' });
    expect(ai.batchLabel).toBe('Schodiště do haly');
    const stairId = (ai.call('stair.createPreset', preset(storeyId)).data as { created: string[] })
      .created[0];
    expect(ai.call('railing.createOnStair', { stairId, side: 'left' }).ok).toBe(true);
    expect(ai.call('ai.batch', { action: 'commit' }).ok).toBe(true);
    expect(editor.history).toEqual(['AI: Schodiště do haly']);
    editor.undo();
    expect(editor.model).toBe(before);

    ai.call('ai.batch', { action: 'begin', label: 'Druhý pokus' });
    ai.call('stair.createPreset', preset(storeyId));
    expect(ai.abortBatch()).toBe('Druhý pokus');
    expect(editor.model).toBe(before);
    expect(ai.batchOpen).toBe(false);
    expect(ai.abortBatch()).toBeNull();
  });

  it(`${P} / RC 1: prázdný projekt bez dávky – sezení bez předpony se chová jako dřív`, () => {
    const registry = createCoreRegistry();
    const ai = new AiSession(createEmptyProject(sequentialIds(), 'X'), { registry });
    expect(ai.batchLabel).toBeNull();
    expect(ai.call('project.summary').ok).toBe(true);
  });
});
