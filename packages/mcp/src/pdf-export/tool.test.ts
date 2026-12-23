// Export PDF přes most k AI (zadání 2026-12-22, bod 9): v režimu souboru PDF sestaví most a uloží ho do složky,
// v připojeném programu dostane bajty od stránky.
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { infoValue, type Model, type PdfReply, type ToolReply } from '@bim-light/core';
import { Bridge, type McpResult } from '../bridge.ts';
import { LivePages } from '../live-pages.ts';
import { openPdf } from '../pdf/read.ts';
import { Router } from '../router.ts';
import { nodePdfEnv, savePdfFiles } from './host.ts';
import { sampleModel } from './read-back.ts';
import { exportFromApp } from './tool.ts';

const dirs: string[] = [];
afterEach(() => dirs.splice(0).forEach((d) => rmSync(d, { recursive: true, force: true })));
const folder = () => {
  const d = mkdtempSync(join(tmpdir(), 'bim-pdf-'));
  dirs.push(d);
  return d.replace(/\\/g, '/');
};
const json = <T>(r: McpResult): T => {
  const t = r.content.find((c) => c.type === 'text');
  return JSON.parse(t && t.type === 'text' ? t.text : 'null') as T;
};

async function project() {
  const dir = folder();
  const router = new Router(new Bridge(), new LivePages({ client: () => 'test', port: () => 0 }));
  await router.callTool('project_open', { path: `${dir}/dum.bim`, create: true, sample: 'vykresy' });
  const run = (args: Record<string, unknown>) =>
    router.callTool('command_run', { name: 'sheet.exportPdf', args });
  return { dir, run };
}

describe('export PDF přes most', () => {
  it('export PDF 9: AI uloží všechny výkresy do složky a dostane stránky, vrstvy a cestu', async () => {
    const { dir, run } = await project();
    const r = await run({ path: dir });
    expect(r.isError).toBeFalsy();
    const [file] = json<PdfReply>(r).files;
    expect(file?.saved && existsSync(file.saved)).toBe(true);
    expect(file).not.toHaveProperty('data');
    expect(file?.layerNames).toContain('Stěny a sloupy');
    const doc = await openPdf(new Uint8Array(readFileSync(file?.saved ?? '')));
    expect(doc.numPages).toBe(file?.pages);
    // Logo s textem převede most na obrázek, takže nic nechybí.
    expect(file?.notes).toEqual([]);
  });

  it('export PDF 9: každý výkres zvlášť; existující soubor se přepíše jen s overwrite', async () => {
    const { dir, run } = await project();
    const each = { path: dir, files: 'each', layers: false };
    const files = json<PdfReply>(await run(each)).files;
    expect(files.length).toBeGreaterThan(1);
    expect(files.every((f) => f.pages === 1 && !f.layerNames.length)).toBe(true);
    expect(readdirSync(dir).filter((n) => n.endsWith('.pdf'))).toHaveLength(files.length);
    expect((await run(each)).isError).toBe(true);
    expect((await run({ ...each, overwrite: true })).isError).toBeFalsy();
  });

  it('export PDF 9: bez složky, s neúplnou nebo neexistující cestou vrátí chybu a nic nezapíše', async () => {
    const { dir, run } = await project();
    for (const path of [undefined, 'pdf', `${dir}/neni`]) expect((await run({ path })).isError).toBe(true);
    expect(readdirSync(dir)).toEqual(['dum.bim']);
  });

  it('export PDF 9: připojený program s path pošle bajty mostu, bez path soubory stáhne sám', async () => {
    const dir = folder();
    const file = { name: 'Výkres.pdf', sheetIds: ['a'], pages: 1, bytes: 4, layerNames: [], notes: [] };
    const call = (_: string, args: Record<string, unknown>): Promise<ToolReply> => {
      const data = args['path'] === undefined ? {} : { data: Buffer.from('%PDF').toString('base64') };
      const plan = { title: 'Dům', colors: 'color', layers: true, files: [{ ...file, ...data }] };
      return Promise.resolve({ ok: true, data: plan });
    };
    const saved = json<PdfReply>(await exportFromApp(call, 'sheet.exportPdf', { path: dir })).files[0];
    expect(readFileSync(saved?.saved ?? '', 'utf8')).toBe('%PDF');
    const own = json<PdfReply>(await exportFromApp(call, 'sheet.exportPdf', {})).files[0];
    expect(own).not.toHaveProperty('saved');
    expect(readdirSync(dir)).toEqual(['Výkres.pdf']);
  });

  it('export PDF 8: logo SVG se špatně zapsaným procentem export neshodí', () => {
    const m = sampleModel('vykresy');
    const officeLogo = 'data:image/svg+xml,<svg width="100%" height="10"/>';
    const own = { ...m, project: { ...m.project, info: { values: { officeLogo }, custom: [] } } };
    expect(infoValue(own as Model, 'officeLogo')).toBe(officeLogo);
    expect(nodePdfEnv(own as Model).images?.size).toBe(0);
  });
});

describe('revize 2026-12-24 / RD-24: jméno PDF z připojené stránky', () => {
  it('RD-24: jméno s cestou nezapíše mimo zvolenou složku', () => {
    const dir = folder();
    mkdirSync(join(dir, 'pdf'));
    const files = [{ name: '../unik.pdf', data: Buffer.from('x').toString('base64') }];
    savePdfFiles(`${dir}/pdf`, { files } as unknown as PdfReply);
    expect(readdirSync(dir)).toEqual(['pdf']);
    expect(readdirSync(join(dir, 'pdf'))).toEqual(['unik.pdf']);
  });
});
