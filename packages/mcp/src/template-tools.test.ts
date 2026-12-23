// Šablony přes most k AI (navrh-sablony-pohledy část 6, SP3): uložit otevřený projekt jako šablonu do složky,
// vypsat ji a založit z ní nový projekt; poškozený soubor ve složce nic nerozbije.
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { parseProject } from '@bim-light/core';
import { Bridge, type McpResult } from './bridge.ts';
import { LivePages } from './live-pages.ts';
import { Router } from './router.ts';

const P = 'navrh-sablony-pohledy / část 6 (most k AI)';
const dirs: string[] = [];
const tmp = () => {
  const d = mkdtempSync(join(tmpdir(), 'bim-tpl-'));
  dirs.push(d);
  return d.replace(/\\/g, '/');
};
afterEach(() => dirs.splice(0).forEach((d) => rmSync(d, { recursive: true, force: true })));

const json = (r: McpResult) => {
  const t = r.content.find((c) => c.type === 'text');
  return JSON.parse(t && t.type === 'text' ? t.text : 'null') as Record<string, unknown>;
};
const router = () => new Router(new Bridge(), new LivePages({ client: () => 'test', port: () => 0 }));

describe(P, () => {
  it(`${P}: nastavení ukázkového domu uložené jako šablona, nový projekt z ní bez prvků`, async () => {
    const dir = tmp();
    const tpl = `${dir}/sablony`;
    const r = router();
    await r.callTool('project_open', { path: `${dir}/zdroj.bim`, create: true, sample: 'dum' });
    const saved = json(await r.callTool('template_saveAs', { name: 'Kancelář 2027', dir: tpl }));
    expect(saved).toMatchObject({ name: 'Kancelář 2027', version: 1 });

    const list = json(await r.callTool('template_list', { dir: tpl }));
    expect(list['saved']).toEqual([expect.objectContaining({ id: saved['id'], name: 'Kancelář 2027' })]);
    expect((list['builtin'] as { id: string }[]).map((b) => b.id)).toContain('builtin-dum');

    const again = json(
      await r.callTool('template_saveAs', { name: 'Kancelář 2027', dir: tpl, replaceId: saved['id'] }),
    );
    expect(again).toMatchObject({ id: saved['id'], version: 2 });

    const path = `${dir}/lipova.bim`;
    const made = await r.callTool('project_newFromTemplate', {
      path,
      templateId: saved['id'],
      name: 'Lipová',
      dir: tpl,
    });
    expect(made.isError).toBeFalsy();
    expect(json(made)['template']).toMatchObject({ name: 'Kancelář 2027', version: 2 });
    const file = parseProject(readFileSync(path, 'utf8'));
    expect(file.ok && Object.keys(file.model.elements)).toEqual([]);
    expect(file.ok && Object.values(file.model.display.styles).map((s) => s.name)).toContain(
      'Projekt – kóty v m',
    );
    expect(file.ok && file.model.project.name).toBe('Lipová');
  });

  it(`${P}: vestavěná šablona bez templateId, poškozený soubor ve složce, existující cíl odmítne`, async () => {
    const dir = tmp();
    const tpl = `${dir}/sablony`;
    const r = router();
    const made = json(await r.callTool('project_newFromTemplate', { path: `${dir}/a.bim`, dir: tpl }));
    expect(made['template']).toMatchObject({ id: 'builtin-zakladni' });
    // Otisky položek šablony potřebuje jen program, AI by zabraly tisíce tokenů.
    expect(Object.keys(made['template'] as object).sort()).toEqual(['id', 'name', 'version']);
    const again = await r.callTool('project_newFromTemplate', { path: `${dir}/a.bim`, dir: tpl });
    expect(json(again)['error']).toMatchObject({ code: 'file' });

    rmSync(tpl, { recursive: true, force: true });
    await r.callTool('template_saveAs', { name: 'A', dir: tpl });
    writeFileSync(join(tpl, 'rozbita.bimtpl'), '{nesmysl');
    const list = json(await r.callTool('template_list', { dir: tpl }));
    expect(list['saved']).toEqual([
      expect.objectContaining({ name: 'A' }),
      { file: 'rozbita.bimtpl', broken: expect.any(String) },
    ]);
    const bad = await r.callTool('project_newFromTemplate', {
      path: `${dir}/b.bim`,
      templateId: 'rozbita',
      dir: tpl,
      discard: true,
    });
    expect(json(bad)['error']).toMatchObject({ message: expect.stringMatching(/není|poškozen/) });
  });
});
