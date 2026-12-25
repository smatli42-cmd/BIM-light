// Zaměření přes most (docs/navrh-teren.md kap. 7, T1c): soubor z cesty → terén. Data jsou vymyšlená.
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { Bridge } from './bridge.ts';
import { LivePages } from './live-pages.ts';
import { Router } from './router.ts';

const dirs: string[] = [];
afterEach(() => dirs.splice(0).forEach((d) => rmSync(d, { recursive: true, force: true })));

const TXT = '001 741600.10 1044000.20 250.10 ter\n002 741610.00 1044001.00 250.40 ter\n003 741605.00 1044012.00 249.90 ter\n004 741603.00 1044005.00 0.00 ter\n'; // prettier-ignore

describe('navrh-teren T1c: terrain_importFile', () => {
  it('navrh-teren T1c: inspect nic nezapíše, vložení založí terén; chybný soubor má jasnou hlášku', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'bim-zam-'));
    dirs.push(dir);
    const file = (n: string) => join(dir, n).replace(/\\/g, '/');
    writeFileSync(file('body.txt'), TXT);
    const r = new Router(new Bridge(), new LivePages({ client: () => 'test', port: () => 0 }));
    const call = async (name: string, args: Record<string, unknown>) => {
      const x = await r.callTool(name, args);
      const t = x.content.find((c) => c.type === 'text');
      return { error: x.isError === true, text: t && t.type === 'text' ? t.text : '' };
    };
    await call('project_open', { path: file('dum.bim'), create: true });
    const info = await call('terrain_importFile', { path: file('body.txt'), inspect: true });
    expect(JSON.parse(info.text)).toMatchObject({
      format: 'txt',
      ask: null,
      facts: { points: 4, withHeight: 3 },
    });
    const georef = { sjtskY: 741600, sjtskX: 1044000, rotationDeg: 0, elevationBpv: 250 };
    const done = await call('terrain_importFile', { path: file('body.txt'), options: { georef } });
    expect(done).toMatchObject({ error: false });
    const issues = await call('command_run', { name: 'terrain.surveyIssues', args: {} });
    expect(issues.text).toContain('"no":"004"');
    expect(await call('terrain_importFile', { path: file('nic.txt') })).toMatchObject({ error: true, text: expect.stringMatching(/neexistuje/) }); // prettier-ignore
  });
});
