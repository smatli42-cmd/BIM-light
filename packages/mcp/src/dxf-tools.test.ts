// Import DXF přes most (docs/navrh-editor-2d-1.md 7.3; docs/navrh-znacky-2d.md Z4): soubor z cesty → značky.
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { Bridge } from './bridge.ts';
import { LivePages } from './live-pages.ts';
import { Router } from './router.ts';

const dirs: string[] = [];
afterEach(() => dirs.splice(0).forEach((d) => rmSync(d, { recursive: true, force: true })));

const DXF = '0\nSECTION\n2\nENTITIES\n0\nCIRCLE\n8\n0\n10\n0\n20\n0\n40\n500\n0\nENDSEC\n0\nEOF\n';

describe('navrh-znacky-2d / Z4: dxf_importFile', () => {
  it('Z4: inspect nic nezapíše, import založí značku; DWG a chybějící soubor mají jasnou hlášku', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'bim-dxf-'));
    dirs.push(dir);
    const file = (n: string) => join(dir, n).replace(/\\/g, '/');
    writeFileSync(file('kruh.dxf'), DXF);
    writeFileSync(file('kruh.dwg'), 'AC1032\0\0\0');
    const r = new Router(new Bridge(), new LivePages({ client: () => 'test', port: () => 0 }));
    const call = async (name: string, args: Record<string, unknown>) => {
      const x = await r.callTool(name, args);
      const t = x.content.find((c) => c.type === 'text');
      return { error: x.isError === true, text: t && t.type === 'text' ? t.text : '' };
    };
    await call('project_open', { path: file('dum.bim'), create: true });
    const info = await call('dxf_importFile', { path: file('kruh.dxf'), inspect: true });
    expect(JSON.parse(info.text)).toMatchObject({ units: 'mm', kind: 'model' });
    const done = await call('dxf_importFile', {
      path: file('kruh.dxf'),
      options: { name: 'Kruh', factor: 0.5 },
    });
    expect(done.error).toBe(false);
    const list = await call('command_run', { name: 'symbolLibrary.list', args: {} });
    expect(list.text).toContain('"name":"Kruh"');
    expect(await call('dxf_importFile', { path: file('kruh.dwg') })).toMatchObject({
      error: true,
      text: expect.stringMatching(/DWG/),
    });
    expect(await call('dxf_importFile', { path: file('nic.dxf') })).toMatchObject({
      error: true,
      text: expect.stringMatching(/neexistuje/),
    });
  });
});
