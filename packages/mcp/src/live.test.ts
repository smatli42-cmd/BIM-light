// Most naživo s falešnou stránkou, bez sítě (navrh-most-nazivo část 4, M1): stránku zastupuje AiSession nad
// editorem se stejnými volbami jako ve webu (živý editor, kroky „AI: …“), spojení je dvojice funkcí v paměti.
import {
  AiSession,
  buildSample,
  createCoreRegistry,
  Editor,
  LIVE_PAGE_TOOLS,
  LIVE_PROTOCOL_VERSION,
  parseBridgeMessage,
  findSample,
  sequentialIds,
} from '@bim-light/core';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { Bridge, type McpResult } from './bridge.ts';
import { GUIDES } from './guides.ts';
import { LivePages, type PageSocket } from './live-pages.ts';
import { Router } from './router.ts';

const P = 'navrh-most-nazivo';

const json = (r: McpResult) => {
  const t = r.content.find((c) => c.type === 'text');
  return JSON.parse(t && t.type === 'text' ? t.text : 'null') as Record<string, unknown>;
};

/** Falešná stránka: AiSession nad „živým“ editorem; zavření spojení = rollback dávky (RC 6). */
function fakePage(pages: LivePages, o: { protocol?: number; project?: string } = {}) {
  const registry = createCoreRegistry();
  const editor = new Editor(buildSample(findSample('schodiste-ai-hala')!, sequentialIds()), {
    registry,
    newId: sequentialIds(9),
  });
  const ai = new AiSession(editor.model, { registry, editor, stepPrefix: 'AI: ' });
  const inbox: string[] = [];
  let toBridge: (t: string) => void = () => {};
  let closeBridge: () => void = () => {};
  let open = true;
  const close = () => {
    if (!open) return;
    open = false;
    ai.abortBatch();
    closeBridge();
  };
  const socket: PageSocket = {
    send: (text) => {
      inbox.push(text);
      const m = parseBridgeMessage(text);
      if (m?.type !== 'call') return;
      const r =
        m.tool === 'app.state' ? { ok: true, data: { undo: editor.history } } : ai.call(m.tool, m.args);
      queueMicrotask(() => open && toBridge(JSON.stringify({ type: 'reply', id: m.id, ...r })));
    },
    close,
    onMessage: (fn) => (toBridge = fn),
    onClose: (fn) => (closeBridge = fn),
  };
  pages.attach(socket);
  toBridge(
    JSON.stringify({
      type: 'hello',
      protocol: o.protocol ?? LIVE_PROTOCOL_VERSION,
      appVersion: 'test',
      schemaVersion: 1,
      projectName: o.project ?? 'Hala',
      url: 'http://localhost:5173/BIM-light/',
      busy: false,
    }),
  );
  const storeyId = Object.values(editor.model.storeys)[0]?.id ?? '';
  return { editor, inbox, close, storeyId };
}

const setup = () => {
  const pages = new LivePages({
    client: () => 'claude-code',
    port: () => 17321,
    folder: 'BIM-light',
    startedAt: '2026-12-09T09:42:00.000Z',
  });
  return { pages, router: new Router(new Bridge(), pages) };
};

const preset = (storeyId: string) => ({
  storeyId,
  shape: 'straight',
  origin: { x: 600, y: 300 },
  width: 1000,
});

describe(`${P} / M1 – most s falešnou stránkou`, () => {
  it(`${P} / část 4: hello → welcome se jménem klienta, složkou a časem spuštění mostu; jiná verze protokolu = refuse`, () => {
    const { pages } = setup();
    const page = fakePage(pages);
    expect(JSON.parse(page.inbox[0] ?? '')).toMatchObject({
      type: 'welcome',
      client: 'claude-code',
      port: 17321,
      folder: 'BIM-light',
      startedAt: '2026-12-09T09:42:00.000Z',
    });
    const old = fakePage(pages, { protocol: 99 });
    expect(JSON.parse(old.inbox[0] ?? '')).toMatchObject({ type: 'refuse' });
    expect(pages.list()).toHaveLength(1);
  });

  it('nález z praxe 31. 12.: guide jde i v připojeném programu a stránka dostane jen nástroje, které zná', async () => {
    const { pages, router } = setup();
    const page = fakePage(pages);
    await router.callTool('app_use');
    const r = await router.callTool('guide', { topic: 'podhledy' });
    expect(r.isError).toBeFalsy();
    expect(r.content[0]).toEqual({ type: 'text', text: GUIDES.podhledy.text });
    expect(router.mode).toBe('app');
    // Ostatní nástroje s jejich příkladem; internet, PDF a soubory na disku obsluhuje most jinde.
    const bridge = new Bridge();
    const own = router.listTools().filter((t) => !/^(site|pdf|project|template|clipboard)_/.test(t.name));
    for (const t of own) await router.callTool(t.name, { ...bridge.tool(t.name)?.examples?.[0] });
    const sent = page.inbox.flatMap((x) => {
      const m = parseBridgeMessage(x);
      return m?.type === 'call' ? [m.tool] : [];
    });
    expect(sent.length).toBeGreaterThan(10);
    expect(sent.filter((x) => !LIVE_PAGE_TOOLS.has(x))).toEqual([]);
  });

  it(`${P} / část 3, RC 5: app_list, jediná stránka se vybere sama, zápis jde do programu`, async () => {
    const { pages, router } = setup();
    expect(json(await router.callTool('app_list'))).toMatchObject({ apps: [], mode: 'file' });
    // Okno Claude Code umí říct, který most v nabídce Připojit AI je jeho.
    expect(json(await router.callTool('app_list'))['bridge']).toEqual({
      port: 17321,
      folder: 'BIM-light',
      startedAt: '2026-12-09T09:42:00.000Z',
    });
    expect((await router.callTool('app_use')).isError).toBe(true);
    const page = fakePage(pages);
    expect(json(await router.callTool('app_list'))['apps']).toMatchObject([
      { appId: 'app-1', projectName: 'Hala' },
    ]);
    // Bez otevřeného souboru a s jednou stránkou: nástroj sady běží rovnou ve stránce.
    const r = await router.callTool('stair_createPreset', preset(page.storeyId));
    expect(r.isError).toBeFalsy();
    expect(router.mode).toBe('app');
    expect(Object.keys(page.editor.model.stairs)).toHaveLength(1);
    expect(page.editor.history.at(-1)).toMatch(/^AI: /);
    expect(json(await router.callTool('app_state'))).toMatchObject({ undo: page.editor.history });
  });

  it(`${P} / RC 1, 4: dávka = jeden krok Zpět; project_save v programu jen poradí`, async () => {
    const { pages, router } = setup();
    const page = fakePage(pages);
    expect(json(await router.callTool('app_use'))).toMatchObject({ using: 'app-1' });
    await router.callTool('ai_batch', { action: 'begin', label: 'Schodiště do haly' });
    const c = json(await router.callTool('stair_createPreset', preset(page.storeyId)));
    const stairId = (c['created'] as string[])[0];
    expect((await router.callTool('railing_createOnStair', { stairId, side: 'left' })).isError).toBeFalsy();
    expect(json(await router.callTool('ai_batch', { action: 'commit' }))).toMatchObject({ steps: 1 });
    expect(page.editor.history).toEqual(['AI: Schodiště do haly']);
    const save = await router.callTool('project_save');
    expect(save.isError).toBe(true);
    expect(json(save)['error']).toMatchObject({
      code: 'live',
      message: expect.stringMatching(/Soubor › Uložit/),
    });
  });

  it(`STAV-ai / Rozhodl Code (command.run): command_run posune stěnu v programu, neznámé jméno odmítne`, async () => {
    const { pages, router } = setup();
    const page = fakePage(pages);
    await router.callTool('app_use');
    const walls = json(await router.callTool('command_run', { name: 'wall.list' })) as unknown as {
      id: string;
    }[];
    const before = page.editor.model;
    const r = await router.callTool('command_run', {
      name: 'wall.move',
      args: { wallIds: [walls[0]?.id], vector: { x: 0, y: 300 } },
    });
    expect(r.isError).toBeFalsy();
    expect(page.editor.model).not.toBe(before);
    expect(page.editor.history.at(-1)).toBe('AI: Přesunout');
    const bad = await router.callTool('command_run', { name: 'app.reload' });
    expect(json(bad)['error']).toMatchObject({ code: 'unknown-tool' });
  });

  it(`${P} / RC 6: odpojení během dávky = rollback v programu a chyba disconnected`, async () => {
    const { pages, router } = setup();
    const page = fakePage(pages);
    const before = page.editor.model;
    await router.callTool('app_use', { appId: 'app-1' });
    await router.callTool('ai_batch', { action: 'begin', label: 'Pokus' });
    await router.callTool('stair_createPreset', preset(page.storeyId));
    page.close();
    expect(page.editor.model).toBe(before);
    expect(pages.list()).toHaveLength(0);
    const r = await router.callTool('ai_batch', { action: 'commit' });
    expect(json(r)['error']).toMatchObject({ code: 'disconnected' });
    expect(router.mode).toBe('file');
  });

  it(`${P} / RC 6: odpověď, na kterou se čeká, při odpojení skončí chybou (žádné věčné čekání)`, async () => {
    const pages = new LivePages({ client: () => 'x', port: () => 1 });
    const page = fakePage(pages);
    // Stránka odpojená dřív, než odpoví (odpověď jde až v další mikroúloze).
    const pending = pages.call('app-1', 'project.summary', {});
    page.close();
    expect(await pending).toMatchObject({ ok: false, error: { code: 'disconnected' } });
  });

  it(`${P} / část 3: project_open s cestou přepne zpět na soubor; dvě stránky = výběr appId`, async () => {
    const { pages, router } = setup();
    fakePage(pages);
    fakePage(pages, { project: 'Druhý' });
    expect(json(await router.callTool('app_use'))['error']).toMatchObject({ code: 'choose-app' });
    expect(json(await router.callTool('app_use', { appId: 'app-2' }))).toMatchObject({ project: 'Druhý' });
    expect(router.mode).toBe('app');
    const bad = await router.callTool('project_open', { path: 'relativni.bim' });
    expect(bad.isError).toBe(true);
    expect(router.mode).toBe('app');
    const dir = mkdtempSync(join(tmpdir(), 'bim-live-'));
    try {
      const path = join(dir, 'hala.bim').split('\\').join('/');
      const ok = await router.callTool('project_open', { path, create: true, sample: 'schodiste-ai-hala' });
      expect(ok.isError).toBeFalsy();
      expect(router.mode).toBe('file');
      expect(json(await router.callTool('app_list'))).toMatchObject({ mode: 'file', file: path });
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
