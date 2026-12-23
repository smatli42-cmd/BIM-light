// Bezpečné zápisy mostu (kontrola mostu 2026-12-23): cizí soubor se nepřepíše, odpojený program neznamená potichu zápis
// do souboru, chybné parametry a pád nástroje jsou čitelná chyba.
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Bridge, type McpResult } from './bridge.ts';
import { pathKey } from './files.ts';
import { LivePages, type PageSocket } from './live-pages.ts';
import { Router } from './router.ts';

const P = 'STAV-ai / kontrola mostu 2026-12-23, bezpečné zápisy';
let dir = '';
afterEach(() => {
  if (dir) rmSync(dir, { recursive: true, force: true });
  dir = '';
});

const json = (r: McpResult) => {
  const t = r.content.find((c) => c.type === 'text');
  return JSON.parse(t && t.type === 'text' ? t.text : 'null') as Record<string, unknown>;
};
const code = (r: McpResult) => (json(r)['error'] as { code: string } | undefined)?.code;

async function opened() {
  dir = mkdtempSync(join(tmpdir(), 'bim-safe-')).split('\\').join('/');
  const pages = new LivePages({ client: () => 'x', port: () => 17321, folder: 'BIM-light' });
  const router = new Router(new Bridge(), pages);
  const path = `${dir}/hala.bim`;
  const o = json(await router.callTool('project_open', { path, create: true, sample: 'schodiste-ai-hala' }));
  const s = o['summary'] as { storeys: { id: string }[]; views: { id: string }[] };
  return { pages, router, path, storeyId: s.storeys[0]?.id ?? '', viewId: s.views[0]?.id ?? '' };
}

/** Stránka, která na každé volání odpoví ok; `choosing` = uživatel ještě vybírá okno. */
function page(pages: LivePages, choosing = false) {
  const calls: string[] = [];
  let toBridge: (t: string) => void = () => {};
  let close: () => void = () => {};
  const socket: PageSocket = {
    send: (t) => {
      const m = JSON.parse(t) as { type: string; id: number; tool: string };
      if (m.type !== 'call') return;
      calls.push(m.tool);
      queueMicrotask(() => toBridge(JSON.stringify({ type: 'reply', id: m.id, ok: true, data: {} })));
    },
    close: () => {},
    onMessage: (f) => (toBridge = f),
    onClose: (f) => (close = f),
  };
  pages.attach(socket);
  const hello = {
    type: 'hello',
    protocol: 1,
    appVersion: 't',
    schemaVersion: 1,
    projectName: 'Dům',
    url: 'x',
    busy: false,
  };
  toBridge(JSON.stringify({ ...hello, ...(choosing ? { choosing } : {}) }));
  const adopt = () => toBridge(JSON.stringify({ type: 'status', projectName: 'Dům', busy: false }));
  return { calls, adopt, close: () => close() };
}

const storey = { name: 'storey.create', args: { name: 'Půda', elevation: 9000, height: 3000 } };

describe(P, () => {
  it(`${P}: soubor, který mezitím uložil někdo jiný, se nepřepíše; s overwrite ano`, async () => {
    const { router, path } = await opened();
    expect((await router.callTool('command_run', storey)).isError).toBeFalsy();
    const other = readFileSync(path, 'utf8').replace(/"name":\s*"Schodiště K0/, '"name": "Cizí práce K0');
    writeFileSync(path, other);
    expect(code(await router.callTool('project_save'))).toBe('changed-on-disk');
    expect(readFileSync(path, 'utf8')).toBe(other);
    expect(json(await router.callTool('project_save', { overwrite: true }))['saved']).toBe(path);
    // Vlastní uložení za změnu cizí rukou nepovažuje.
    const more = await router.callTool('command_run', {
      ...storey,
      args: { ...storey.args, name: 'Půda 2', elevation: 12000 },
    });
    expect(more.isError).toBeFalsy();
    expect((await router.callTool('project_save')).isError).toBeFalsy();
  });

  it.runIf(process.platform === 'win32')(
    `${P}: tatáž cesta jinak zapsaná je týž soubor (Windows)`,
    async () => {
      const { router, path } = await opened();
      expect(pathKey(path.toUpperCase().replace(/\//g, '\\'))).toBe(pathKey(path));
      const same = path.replace(/\//g, '\\').replace('hala', 'HALA');
      expect((await router.callTool('project_save', { path: same })).isError).toBeFalsy();
    },
  );

  it(`${P}: obrázek nepřepíše cizí soubor; vlastní při další kontrole ano`, async () => {
    const { router, viewId } = await opened();
    const path = `${dir}/foto.png`;
    writeFileSync(path, 'cizí');
    expect(code(await router.callTool('drawing_render', { viewId, path }))).toBe('file');
    expect(readFileSync(path, 'utf8')).toBe('cizí');
    const mine = { viewId, path: `${dir}/pohled.png` };
    for (let i = 0; i < 2; i++) expect((await router.callTool('drawing_render', mine)).isError).toBeFalsy();
    expect((await router.callTool('drawing_render', { viewId, path, overwrite: true })).isError).toBeFalsy();
  });

  it(`${P}: po odpojení programu nejde zápis potichu do dřív otevřeného souboru`, async () => {
    const { router, pages, path } = await opened();
    const p = page(pages);
    await router.callTool('app_use');
    await router.callTool('command_run', storey);
    p.close();
    const before = readFileSync(path, 'utf8');
    for (let i = 0; i < 2; i++)
      expect(code(await router.callTool('command_run', storey))).toBe('disconnected');
    expect(code(await router.callTool('project_save'))).toBe('disconnected');
    expect(readFileSync(path, 'utf8')).toBe(before);
    expect((await router.callTool('command_find', { query: 'stěna' })).isError).toBeFalsy();
    // Nová stránka se sama nevezme (může být jiný projekt) – až app_use.
    const again = page(pages);
    expect(code(await router.callTool('command_run', storey))).toBe('disconnected');
    await router.callTool('app_use');
    expect((await router.callTool('command_run', storey)).isError).toBeFalsy();
    expect(again.calls).toEqual(['command.run']);
  });

  it(`${P}: neuložená práce v souboru z doby před připojením programu jde po odpojení uložit`, async () => {
    const { router, pages, path } = await opened();
    expect((await router.callTool('command_run', storey)).isError).toBeFalsy();
    const p = page(pages);
    await router.callTool('app_use');
    p.close();
    expect(code(await router.callTool('command_run', storey))).toBe('disconnected');
    expect(code(await router.callTool('project_open', { path }))).toBe('unsaved');
    expect(json(await router.callTool('project_save'))['saved']).toBe(path);
    expect(readFileSync(path, 'utf8')).toContain('Půda');
    // Uloženo: další zápis do souboru pořád až po výslovném project_open.
    expect(code(await router.callTool('command_run', storey))).toBe('disconnected');
    expect((await router.callTool('project_open', { path })).isError).toBeFalsy();
  });

  it(`${P}: command_run se jménem s podtržítkem kreslí obrázek a uloží ho jako drawing_render`, async () => {
    const { router, viewId } = await opened();
    const path = `${dir}/pohled.png`;
    const r = await router.callTool('command_run', { name: 'drawing_render', args: { viewId, path } });
    expect(r.content.some((c) => c.type === 'image')).toBe(true);
    expect(readFileSync(path).subarray(1, 4).toString()).toBe('PNG');
  });

  it(`${P}: bod nástroje mostu smí být i [x, y] (PM5-9)`, async () => {
    const { router, storeyId } = await opened();
    const paste = { path: `${dir}/neni.bimmod`, storeyId, point: [100, 200] };
    // Prošel kontrolou parametrů; chybí až soubor.
    expect(code(await router.callTool('clipboard_pasteFile', paste))).toBe('file');
  });

  it(`fronta MV1209-2: stránka, kde uživatel teprve vybírá okno, není připojená – app_use poradí, nečeká 60 s`, async () => {
    const pages = new LivePages({ client: () => 'x', port: () => 17321 });
    const router = new Router(new Bridge(), pages);
    const p = page(pages, true);
    expect(json(await router.callTool('app_list'))['apps']).toMatchObject([{ waiting: true }]);
    const r = await router.callTool('app_use');
    expect(code(r)).toBe('waiting');
    expect(JSON.stringify(json(r))).toMatch(/volá vás.*17321/);
    expect(code(await router.callTool('app_state'))).toBe('waiting');
    expect(code(await router.callTool('command_run', storey))).toBe('no-project');
    p.adopt();
    expect((await router.callTool('app_use')).isError).toBeFalsy();
  });

  it(`${P} 3: command_find a guide jdou bez projektu, zápis ne`, async () => {
    const router = new Router(new Bridge(), new LivePages({ client: () => 'x', port: () => 0 }));
    const r = json(await router.callTool('command_find', { query: 'posun stěny' }));
    expect((r['results'] as { name: string }[]).map((x) => x.name)).toContain('wall.move');
    expect((await router.callTool('guide', { topic: 'soubor' })).isError).toBeFalsy();
    expect(code(await router.callTool('command_run', { name: 'wall.list' }))).toBe('no-project');
  });

  it(`${P}: překlep v parametru nástroje mostu se odmítne, ne ignoruje; pád nástroje = chyba, ne výjimka`, async () => {
    const { router, path } = await opened();
    const bad = await router.callTool('project_save', { cesta: path });
    expect(code(bad)).toBe('invalid-params');
    expect(JSON.stringify(json(bad))).toMatch(/cesta: neznámý parametr/);
    const bridge = new Bridge();
    vi.spyOn(bridge, 'callTool').mockImplementation(() => {
      throw new Error('bum');
    });
    const quiet = vi.spyOn(console, 'error').mockImplementation(() => {});
    const r = await new Router(bridge, new LivePages({ client: () => 'x', port: () => 0 })).callTool(
      'project_open',
      { path },
    );
    quiet.mockRestore();
    expect(code(r)).toBe('exception');
    expect(JSON.stringify(json(r))).toMatch(/project_open selhal: bum/);
  });
});
