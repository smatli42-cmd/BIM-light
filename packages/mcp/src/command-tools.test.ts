// Most k AI: obecný přístup k celému registru (rozšíření K0 2026-12-09 na pokyn uživatele, základy 6 a 15).
// command_find / command_run v režimu souboru; v programu je hlídá live.test.ts a stránka live-command.test.ts.
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { Bridge, type McpResult } from './bridge.ts';
import { INSTRUCTIONS, REGISTRY_GUIDE } from './instructions.ts';
import type { LivePages } from './live-pages.ts';
import { isPng } from './png.ts';
import { Router } from './router.ts';

const P = 'STAV-ai / Rozhodl Code (command.run) – most';
const dirs: string[] = [];
afterEach(() => dirs.splice(0).forEach((d) => rmSync(d, { recursive: true, force: true })));

const json = (r: McpResult) => {
  const t = r.content.find((c) => c.type === 'text');
  return JSON.parse(t && t.type === 'text' ? t.text : 'null') as Record<string, unknown>;
};

function hall() {
  const d = mkdtempSync(join(tmpdir(), 'bim-mcp-'));
  dirs.push(d);
  const b = new Bridge();
  const o = json(
    b.callTool('project_open', { path: `${d}/hala.bim`, create: true, sample: 'schodiste-ai-hala' }),
  );
  return { b, storeyId: (o['summary'] as { storeys: { id: string }[] }).storeys[0]?.id ?? '' };
}

describe(`${P}`, () => {
  it(`${P}: seznam nástrojů má command_find a command_run (zápis, může mazat); pokyny je zmiňují`, () => {
    const tools = new Bridge().listTools();
    const find = tools.find((t) => t.name === 'command_find');
    const run = tools.find((t) => t.name === 'command_run');
    expect(find?.annotations).toEqual({ readOnlyHint: true, openWorldHint: false });
    expect(run?.annotations).toEqual({ readOnlyHint: false, destructiveHint: true, openWorldHint: false });
    expect(run?.description).toMatch(/nikdy/);
    expect(INSTRUCTIONS).toContain(REGISTRY_GUIDE);
    expect(REGISTRY_GUIDE).toMatch(/stěny, desky, podlaží, místnosti, okna, střechy/);
    expect(REGISTRY_GUIDE).toMatch(/nikdy nepřepisuj jako text/);
  });

  it(`${P}: v souboru command_find najde posun stěny, command_run ho spustí s rozdílem`, () => {
    const { b } = hall();
    const found = json(b.callTool('command_find', { query: 'posun stěny' }))['results'] as { name: string }[];
    expect(found.map((r) => r.name)).toContain('wall.move');
    const walls = JSON.parse(
      (b.callTool('command_run', { name: 'wall.list' }).content[0] as { text: string }).text,
    ) as { id: string }[];
    const r = b.callTool('command_run', {
      name: 'wall.move',
      args: { wallIds: [walls[0]?.id], vector: { x: 0, y: 200 } },
    });
    expect(r.isError).toBeFalsy();
    expect(json(r)['diff']).toMatchObject({ elements: { changed: expect.arrayContaining([walls[0]?.id]) } });
    const bad = b.callTool('command_run', { name: 'project.save' });
    expect(bad.isError).toBe(true);
  });

  it(`${P}: command_run s drawing.render vrátí obrázek jako drawing_render`, () => {
    const { b, storeyId } = hall();
    const created = json(
      b.callTool('stair_createPreset', {
        storeyId,
        shape: 'straight',
        origin: { x: 600, y: 300 },
        width: 1000,
      }),
    )['created'] as string[];
    const r = b.callTool('command_run', {
      name: 'drawing.render',
      args: { stairId: created[0], kind: 'plan', width: 400 },
    });
    const img = r.content.find((c) => c.type === 'image');
    expect(img && img.type === 'image' && isPng(Buffer.from(img.data, 'base64'))).toBe(true);
  });

  it('fronta MV1209-5: query_run jen čte (readOnlyHint), zápis a export souborů odmítne', () => {
    const { b } = hall();
    const tool = b.listTools().find((t) => t.name === 'query_run');
    expect(tool?.annotations).toEqual({ readOnlyHint: true, openWorldHint: false });
    expect(tool?.inputSchema['properties']).not.toHaveProperty('dryRun');
    const args = { name: 'wall.list', fields: ['id'], limit: 2 };
    expect(b.callTool('query_run', args)).toEqual(b.callTool('command_run', args));
    for (const name of ['wall.move', 'sheet.exportPdf', 'neni.dotaz']) {
      const r = b.callTool('query_run', { name });
      expect(r.isError, name).toBe(true);
      expect(json(r)['error'], name).toMatchObject({ code: 'not-a-query' });
    }
    expect(INSTRUCTIONS).toContain('query_run');
  });

  it('fronta MV1209-5: query_run jde přes Router do připojené stránky jako command.run', async () => {
    const calls: unknown[] = [];
    const page = {
      appId: 'app-1',
      projectName: 'Hala',
      url: 'x',
      busy: false,
    };
    const pages = {
      list: () => [page],
      port: () => 0,
      stopCalling: () => {},
      call: (_id: string, tool: string, args: unknown) => {
        calls.push({ tool, args });
        return Promise.resolve({ ok: true, data: [] });
      },
    } as unknown as LivePages;
    const router = new Router(new Bridge(), pages);
    await router.callTool('app_use');
    await router.callTool('query_run', { name: 'wall_list' });
    expect((await router.callTool('query_run', { name: 'wall.delete' })).isError).toBe(true);
    expect(calls).toEqual([{ tool: 'command.run', args: { name: 'wall.list' } }]);
  });
});
