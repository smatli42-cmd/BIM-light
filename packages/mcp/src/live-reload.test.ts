// Soubor vs. připojený program (oprava 2026-12-09): varování při project_open, načtení stránky po project_save,
// odmítnutí uživatelem, starší stránka bez app.reload. Stránka je falešná, bez sítě.
import {
  LIVE_RELOAD_LATE,
  LIVE_RELOAD_OTHER_FILE,
  LIVE_RELOAD_REFUSED,
  LIVE_RELOAD_TOOL,
  parseBridgeMessage,
} from '@bim-light/core';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { Bridge, type McpResult } from './bridge.ts';
import { LivePages, type PageSocket } from './live-pages.ts';
import { CALLING_MS } from './live-pages.ts';
import { RELOAD_VALID_MS } from './live-reload.ts';
import { Router } from './router.ts';

const P = 'navrh-most-nazivo / soubor vs. program';

const json = (r: McpResult) => {
  const t = r.content.find((c) => c.type === 'text');
  return JSON.parse(t && t.type === 'text' ? t.text : 'null') as Record<string, unknown>;
};

type Answer = 'load' | 'refuse' | 'old' | 'late' | 'other-file';
const CODES = { refuse: LIVE_RELOAD_REFUSED, late: LIVE_RELOAD_LATE, 'other-file': LIVE_RELOAD_OTHER_FILE };

/** Stránka: odpoví na app.reload podle `answer` (old = starší stránka, nástroj nezná) a zapíše, co dostala. */
function page(pages: LivePages, o: { projectId?: string; answer?: Answer } = {}) {
  const got: Record<string, unknown>[] = [];
  const inbox: Record<string, unknown>[] = [];
  let toBridge: (t: string) => void = () => {};
  const reply = (id: number, r: object) =>
    queueMicrotask(() => toBridge(JSON.stringify({ type: 'reply', id, ...r })));
  const socket: PageSocket = {
    send: (t) => {
      inbox.push(JSON.parse(t) as Record<string, unknown>);
      const m = parseBridgeMessage(t);
      if (m?.type !== 'call') return;
      got.push({ tool: m.tool, ...m.args });
      const answer = o.answer ?? 'load';
      if (answer === 'old' || m.tool !== LIVE_RELOAD_TOOL)
        return reply(m.id, { ok: false, error: { code: 'unknown-tool', message: 'neznám' } });
      if (answer !== 'load')
        return reply(m.id, { ok: false, error: { code: CODES[answer], message: 'nenačteno' } });
      reply(m.id, {
        ok: true,
        data: { reloaded: true, fileName: m.args['fileName'], discardedUnsaved: false },
      });
    },
    close: () => {},
    onMessage: (fn) => (toBridge = fn),
    onClose: () => {},
  };
  pages.attach(socket);
  const hello = {
    type: 'hello',
    protocol: 1,
    appVersion: 't',
    schemaVersion: 1,
    projectName: 'Hala',
    url: 'x',
    busy: false,
  };
  toBridge(JSON.stringify({ ...hello, ...(o.projectId ? { projectId: o.projectId } : {}) }));
  return { got, inbox };
}

let dir = '';
afterEach(() => dir && rmSync(dir, { recursive: true, force: true }));

async function opened() {
  dir = mkdtempSync(join(tmpdir(), 'bim-reload-'));
  const bridge = new Bridge();
  const pages = new LivePages({ client: () => 'claude-code', port: () => 17321 });
  const router = new Router(bridge, pages);
  const path = join(dir, 'novy-projekt.bim').split('\\').join('/');
  const open = await router.callTool('project_open', { path, create: true, sample: 'schodiste-ai-hala' });
  return { bridge, pages, router, path, open, id: bridge.projectId as string };
}

const STAIR = { shape: 'straight', origin: { x: 600, y: 300 }, width: 1000 };

async function addStair(router: Router) {
  const storeyId = (json(await router.callTool('project_summary'))['storeys'] as { id: string }[])[0]?.id;
  expect((await router.callTool('stair_createPreset', { ...STAIR, storeyId })).isError).toBeFalsy();
}

describe(P, () => {
  it(`${P}: project_open bez připojené stránky – bez varování`, async () => {
    const { open } = await opened();
    expect(json(open)).not.toHaveProperty('liveWarning');
  });

  it(`${P}: project_open při připojené stránce – varování liveWarning, soubor se otevře (neodmítá)`, async () => {
    dir = mkdtempSync(join(tmpdir(), 'bim-reload-'));
    const pages = new LivePages({ client: () => 'c', port: () => 17321 });
    const router = new Router(new Bridge(), pages);
    page(pages, { projectId: 'jiny' });
    const path = join(dir, 'a.bim').split('\\').join('/');
    const r = await router.callTool('project_open', { path, create: true });
    expect(r.isError).toBeFalsy();
    expect(String(json(r)['liveWarning'])).toMatch(/změny se v programu neukážou.*app_use/);
    expect(router.mode).toBe('file');
    const t = await router.callTool('project_newFromTemplate', {
      path: join(dir, 'b.bim').split('\\').join('/'),
    });
    expect(json(t)['liveWarning']).toBeDefined();
  });

  it(`${P}: project_save – stránka s týmž projektem dostane obsah souboru a načte se`, async () => {
    const { pages, router, path, id } = await opened();
    const p = page(pages, { projectId: id });
    await addStair(router);
    const r = json(await router.callTool('project_save'));
    expect(r['program']).toMatchObject({ reloaded: true, appId: 'app-1', fileName: 'novy-projekt.bim' });
    expect(p.got).toEqual([
      {
        tool: LIVE_RELOAD_TOOL,
        fileName: 'novy-projekt.bim',
        projectId: id,
        text: readFileSync(path, 'utf8'),
        savedAt: expect.any(Number),
        validMs: RELOAD_VALID_MS,
      },
    ]);
  });

  it(`${P}: project_save – uživatel odmítl (neuložené změny v programu) = program › refused`, async () => {
    const { pages, router, id } = await opened();
    page(pages, { projectId: id, answer: 'refuse' });
    const r = json(await router.callTool('project_save'));
    expect(r['saved']).toBeDefined();
    expect(r['program']).toMatchObject({ reloaded: false, refused: true });
  });

  it(`${P}: project_save – starší stránka (bez projectId nebo bez app.reload) = rada Soubor › Otevřít`, async () => {
    const a = await opened();
    page(a.pages);
    const r = json(await a.router.callTool('project_save'))['program'] as Record<string, unknown>;
    expect(r).toMatchObject({ reloaded: false, tellUser: expect.stringMatching(/Soubor › Otevřít/) });
    rmSync(dir, { recursive: true, force: true });
    const b = await opened();
    page(b.pages, { projectId: b.id, answer: 'old' });
    const s = json(await b.router.callTool('project_save'))['program'] as Record<string, unknown>;
    expect(s).toMatchObject({ reloaded: false, reason: expect.stringMatching(/starší verze/) });
  });

  it(`${P}: project_save – v programu jiný projekt = nic se nenačte; bez stránky výsledek bez program`, async () => {
    const a = await opened();
    const p = page(a.pages, { projectId: 'jiny-projekt' });
    const r = json(await a.router.callTool('project_save'));
    expect(r['program']).toMatchObject({ reloaded: false, reason: expect.stringMatching(/jiný projekt/) });
    expect(p.got).toEqual([]);
    rmSync(dir, { recursive: true, force: true });
    const b = await opened();
    expect(json(await b.router.callTool('project_save'))).not.toHaveProperty('program');
  });

  it(`fronta MV1209-4: víc stránek s týmž projektem – načtou se všechny, kopie pod jiným názvem zůstane`, async () => {
    const { pages, router, id } = await opened();
    const all = [
      page(pages, { projectId: id }),
      page(pages, { projectId: id }),
      page(pages, { projectId: id, answer: 'other-file' }),
      page(pages, { projectId: 'jiny' }),
    ];
    const r = json(await router.callTool('project_save'))['program'];
    expect(all.map((p) => p.got.length)).toEqual([1, 1, 1, 0]);
    expect(r).toMatchObject({
      reloaded: true,
      pages: [
        { appId: 'app-1', reloaded: true },
        { appId: 'app-2', reloaded: true },
        { appId: 'app-3', reloaded: false, tellUser: expect.stringMatching(/zůstal jeho soubor/) },
      ],
    });
  });

  it(`fronta MV1209-3: pozdní odpověď uživatele = nenačteno, late a rada Soubor › Otevřít`, async () => {
    const { pages, router, id } = await opened();
    page(pages, { projectId: id, answer: 'late' });
    expect(json(await router.callTool('project_save'))['program']).toMatchObject({
      reloaded: false,
      late: true,
      tellUser: expect.stringMatching(/Soubor › Otevřít/),
    });
  });

  it(`fronta MV1209-1: po app_use most stránkám oznámí, že už nevolá`, async () => {
    const pages = new LivePages({ client: () => 'c', port: () => 17321 });
    const router = new Router(new Bridge(), pages);
    await router.callTool('app_list');
    const p = page(pages);
    expect(p.inbox.at(-1)).toMatchObject({ type: 'welcome', calling: true });
    await router.callTool('app_use');
    expect(p.inbox.at(-1)).toMatchObject({ type: 'welcome' });
    expect(p.inbox.at(-1)).not.toHaveProperty('calling');
    expect(CALLING_MS).toBeGreaterThan(0);
  });
});
