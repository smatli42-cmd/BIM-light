// Most naživo M2 s falešnou stránkou (navrh-most-nazivo část 3, 4): snímek plátna projde k AI jako obrázek MCP
// s popisem, app_view a app_selection se předají stránce, chyby programu přijdou v app_state. Bez sítě:
// stránku zastupuje dvojice funkcí v paměti, „plátno“ je PNG z resvg.
import { LIVE_PROTOCOL_VERSION, parseBridgeMessage, type ToolReply } from '@bim-light/core';
import { describe, expect, it } from 'vitest';
import { Bridge, type McpResult } from './bridge.ts';
import { GUIDES } from './guides.ts';
import { LivePages, type PageSocket } from './live-pages.ts';
import { isPng, svgToPng } from './png.ts';
import { Router } from './router.ts';

const P = 'navrh-most-nazivo / M2';

const PNG = svgToPng(
  '<svg xmlns="http://www.w3.org/2000/svg" width="40" height="20"><rect width="20" height="20" fill="red"/></svg>',
).toString('base64');

const json = (r: McpResult) => {
  const t = r.content.find((c) => c.type === 'text');
  return JSON.parse(t && t.type === 'text' ? t.text : 'null') as Record<string, unknown>;
};

/** Falešná stránka: na nástroje rozhraní odpoví předem danou odpovědí, volání si zapíše. */
function fakePage(pages: LivePages, answers: Record<string, ToolReply>) {
  const calls: { tool: string; args: Record<string, unknown> }[] = [];
  let toBridge: (t: string) => void = () => {};
  const socket: PageSocket = {
    send: (text) => {
      const m = parseBridgeMessage(text);
      if (m?.type !== 'call') return;
      calls.push({ tool: m.tool, args: m.args });
      const r = answers[m.tool] ?? { ok: false, error: { code: 'unknown-tool', message: m.tool } };
      queueMicrotask(() => toBridge(JSON.stringify({ type: 'reply', id: m.id, ...r })));
    },
    close: () => {},
    onMessage: (fn) => (toBridge = fn),
    onClose: () => {},
  };
  pages.attach(socket);
  const hello = { type: 'hello', protocol: LIVE_PROTOCOL_VERSION, appVersion: 'test', schemaVersion: 1 };
  toBridge(JSON.stringify({ ...hello, projectName: 'Hala', url: 'http://localhost:5173/', busy: false }));
  return calls;
}

const capture = {
  png: PNG,
  width: 40,
  height: 20,
  kind: '2d',
  view: { id: 'v1', name: '1NP' },
  storey: '1NP',
  scale: 50,
  selection: 1,
};

const setup = (answers: Record<string, ToolReply>) => {
  const pages = new LivePages({ client: () => 'claude-code', port: () => 17321 });
  const router = new Router(new Bridge(), pages);
  return { router, calls: fakePage(pages, answers) };
};

describe(`${P} – ověření snímkem přes most`, () => {
  it(`${P} / část 3: app_capture, app_view, app_selection jsou v seznamu nástrojů jen ke čtení`, () => {
    const tools = new Bridge().listTools();
    for (const n of ['app_capture', 'app_view', 'app_selection'])
      expect(tools.find((t) => t.name === n)?.annotations.readOnlyHint, n).toBe(true);
  });

  it(`${P} / část 4: snímek ze stránky projde jako obrázek PNG (image) a popis`, async () => {
    const { router, calls } = setup({ 'app.capture': { ok: true, data: capture } });
    const r = await router.callTool('app_capture', { target: 'plan', maxSize: 800 });
    expect(r.isError).toBeFalsy();
    const img = r.content[0];
    expect(img).toMatchObject({ type: 'image', mimeType: 'image/png' });
    expect(isPng(Buffer.from(img && img.type === 'image' ? img.data : '', 'base64'))).toBe(true);
    // Popis bez obrázku v textu (base64 by stál tokeny dvakrát).
    expect(json(r)).toEqual({ ...capture, png: undefined });
    expect(JSON.stringify(r.content[1])).not.toContain(PNG.slice(0, 40));
    expect(calls).toEqual([{ tool: 'app.capture', args: { target: 'plan', maxSize: 800 } }]);
  });

  it(`${P}: stránka bez obrázku = chyba capture; chyba stránky (3D zavřené) jde AI s radou`, async () => {
    const bad = setup({ 'app.capture': { ok: true, data: { width: 1 } } });
    expect(json(await bad.router.callTool('app_capture'))['error']).toMatchObject({ code: 'capture' });
    const closed = setup({
      'app.capture': { ok: false, error: { code: 'no-3d', message: 'app_view {"mode": "3d"}' } },
    });
    const r = await closed.router.callTool('app_capture', { target: '3d' });
    expect(r.isError).toBe(true);
    expect(json(r)['error']).toMatchObject({ code: 'no-3d', message: expect.stringContaining('app_view') });
  });

  it(`${P}: app_view a app_selection se předají stránce; app_state nese chyby programu`, async () => {
    const errors = [{ at: '2026-12-08T10:00:00Z', source: 'console', message: 'Chyba kresby' }];
    const { router, calls } = setup({
      'app.view': { ok: true, data: { view: { mode: '3d' } } },
      'app.selection': { ok: true, data: { selected: ['s1'], missing: [] } },
      'app.state': { ok: true, data: { errors, errorCount: 1 } },
    });
    expect(json(await router.callTool('app_view', { mode: '3d', zoomTo: 'all' }))).toMatchObject({
      view: { mode: '3d' },
    });
    expect(json(await router.callTool('app_selection', { ids: ['s1'] }))).toMatchObject({ selected: ['s1'] });
    expect(json(await router.callTool('app_state'))).toMatchObject({ errors, errorCount: 1 });
    expect(calls.map((c) => c.tool)).toEqual(['app.view', 'app.selection', 'app.state']);
  });

  it(`${P}: bez připojené stránky app_capture poradí Připojit AI (no-app)`, async () => {
    const router = new Router(new Bridge(), new LivePages({ client: () => '', port: () => 1 }));
    expect(json(await router.callTool('app_capture'))['error']).toMatchObject({ code: 'no-app' });
  });
});

describe(`${P} – pokyny mostu`, () => {
  it(`${P} / RC 7: po zápisu app_capture a app_state (chyby), čísla z stair_get / stair_check, tři kola`, () => {
    const loop = GUIDES.program.text.slice(GUIDES.program.text.indexOf('Ověřovací smyčka'));
    for (const w of ['app_capture', 'app_state', 'errors', 'stair_get', 'stair_check', 'tři kola'])
      expect(loop, w).toContain(w);
  });
});

describe('nález z praxe 2026-12-31 / most a stránka, která nestíhá', () => {
  it('nález z praxe 2026-12-31 / most: volání říká, do kdy se čeká; po vypršení AI ví, že má zápis nejdřív ověřit', async () => {
    const pages = new LivePages({ client: () => 'claude-code', port: () => 17321, timeoutMs: 20 });
    const sent: { until?: number; at: number }[] = [];
    let toBridge: (t: string) => void = () => {};
    pages.attach({
      send: (text) => {
        const m = parseBridgeMessage(text);
        if (m?.type === 'call') sent.push({ ...m, at: Date.now() });
      },
      close: () => {},
      onMessage: (fn) => (toBridge = fn),
      onClose: () => {},
    });
    const hello = { type: 'hello', protocol: LIVE_PROTOCOL_VERSION, appVersion: 'test', schemaVersion: 1 };
    toBridge(JSON.stringify({ ...hello, projectName: 'Hala', url: 'http://localhost:5173/', busy: false }));
    const from = Date.now();
    const r = await pages.call(pages.list()[0]?.appId ?? '', 'app.capture', {});
    expect(r.error).toMatchObject({ code: 'timeout', message: expect.stringContaining('app_state') });
    expect(sent[0]?.until).toBeGreaterThanOrEqual(from + 20);
    // Mez proti okamžiku odeslání: časovač smí vypršet o 1 ms dřív, než ukážou hodiny.
    expect(sent[0]?.until).toBeLessThanOrEqual((sent[0]?.at ?? 0) + 20);
  });
});
