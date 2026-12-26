// Most k AI: drawing_render nakreslí libovolný pohled projektu podle id a uloží ho do souboru (průzkum pult
// recepce přes MCP 2026-12-17 – AI výkresy nábytku neviděla). Ukázka a3d = pult recepce.
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { Bridge, type McpResult } from './bridge.ts';
import { GUIDES } from './guides.ts';
import { isPng } from './png.ts';

const P = 'pruzkum pult recepce MCP (2026-12-17) / drawing_render pohledů';
const dirs: string[] = [];
afterEach(() => dirs.splice(0).forEach((d) => rmSync(d, { recursive: true, force: true })));

const parse = <T>(r: McpResult): T => {
  const t = r.content.find((c) => c.type === 'text');
  return JSON.parse(t && t.type === 'text' ? t.text : 'null') as T;
};
const json = (r: McpResult) => parse<Record<string, unknown>>(r);
const run = <T>(b: Bridge, name: string, args: Record<string, unknown>) =>
  parse<T>(b.callTool('command_run', { name, args }));

interface Views {
  readonly top: string;
  readonly front: string;
  readonly section: string;
  readonly legend: string;
}

function counter() {
  const d = mkdtempSync(join(tmpdir(), 'bim-mcp-'));
  dirs.push(d);
  const b = new Bridge();
  b.callTool('project_open', { path: `${d}/pult.bim`, create: true, sample: 'a3d' });
  const id = run<{ id: string }[]>(b, 'cabinet.list', {})[0]!.id;
  run(b, 'pieceDrawing.create', { targetId: id });
  const list = run<{ views: { side: string; sectionId: string }[] }[]>(b, 'pieceDrawing.list', {
    targetId: id,
  });
  const views = Object.fromEntries(list[0]?.views.map((x) => [x.side, x.sectionId]) ?? []);
  const legend = run<{ created: string[] }>(b, 'schedule.create', {
    ...{ source: 'cabinet-parts', name: 'Pult recepce – legenda' },
  }).created[0];
  const v = { ...views, legend } as unknown as Views;
  return { b, dir: d.replace(/\\/g, '/'), v };
}

describe(P, () => {
  it(`${P}: půdorys, čelo, řez i legenda pultu jako PNG s popisem`, () => {
    const { b, v } = counter();
    const ids = [v.top, v.front, v.section, v.legend];
    const kinds = ids.map((viewId) => {
      const r = b.callTool('drawing_render', { viewId, width: 800 });
      const img = r.content.find((c) => c.type === 'image');
      expect(img && img.type === 'image' && isPng(Buffer.from(img.data, 'base64'))).toBe(true);
      const info = json(r);
      expect(info['caption']).toMatch(/Pult recepce|P1/);
      return info['kind'];
    });
    expect(kinds).toEqual(['section', 'section', 'section', 'schedule']);
  });

  it(`${P}: path uloží PNG nebo SVG; špatná cesta a neznámé id = chyba`, () => {
    const { b, dir, v } = counter();
    const png = `${dir}/celo.png`;
    const r = b.callTool('drawing_render', { viewId: v.front, path: png });
    expect(json(r)['saved']).toBe(png);
    expect(isPng(readFileSync(png))).toBe(true);
    b.callTool('command_run', {
      name: 'drawing.render',
      args: { viewId: v.section, path: `${dir}/rez.svg` },
    });
    expect(readFileSync(`${dir}/rez.svg`, 'utf8')).toMatch(/^<svg/);
    expect(b.callTool('drawing_render', { viewId: v.front, path: 'pohled.png' }).isError).toBe(true);
    expect(b.callTool('drawing_render', { viewId: v.front, path: `${dir}/a.jpg` }).isError).toBe(true);
    expect(existsSync(`${dir}/a.jpg`)).toBe(false);
    expect(b.callTool('drawing_render', { viewId: 'nic' }).isError).toBe(true);
    expect(b.callTool('drawing_render', {}).isError).toBe(true);
  });

  it(`${P}: pokyny serveru zmiňují drawing_render pro nábytek a pohledy`, () => {
    expect(GUIDES.vykresy.text).toMatch(/drawing_render \{viewId\}/);
    expect(GUIDES.vykresy.text).toMatch(/pieceDrawing\.create/);
  });
});
