// Převzít nastavení přes most k AI (navrh-sablony-pohledy část 6, SP4): zdroj ze souboru nebo ze složky šablon,
// náhled nanečisto, stav šablony projektu a uložení nastavení do šablony – nad souborem i v otevřeném programu.
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import {
  AiSession,
  createCoreRegistry,
  createEmptyProject,
  Editor,
  LIVE_PROTOCOL_VERSION,
  parseBridgeMessage,
  parseProject,
  parseTemplate,
  sequentialIds,
  serializeProject,
  STAIR_TOOLSET,
  STANDARDS_CORE_TOOLS,
  TemplateStore,
} from '@bim-light/core';
import { Bridge, type McpResult } from './bridge.ts';
import { LivePages, type PageSocket } from './live-pages.ts';
import { Router } from './router.ts';
import { diskPlatform } from './template-tools.ts';

const P = 'navrh-sablony-pohledy / část 6 (most k AI, převzít nastavení)';
const dirs: string[] = [];
const tmp = () => {
  const d = mkdtempSync(join(tmpdir(), 'bim-std-'));
  dirs.push(d);
  return d.replace(/\\/g, '/');
};
afterEach(() => dirs.splice(0).forEach((d) => rmSync(d, { recursive: true, force: true })));

interface Counts {
  counts: Record<string, number>;
}
/** Pole odpovědí nástrojů, na která se testy ptají. */
interface Reply {
  [key: string]: unknown;
  id: string;
  preview: { parts: { key: string; items: unknown[] }[] };
  applied: Counts;
  report: Counts;
  changes: unknown[];
  update: Record<string, string[]>;
  error?: { code: string; message: string };
}
const json = (r: McpResult) => {
  const t = r.content.find((c) => c.type === 'text');
  return JSON.parse(t && t.type === 'text' ? t.text : 'null') as Reply;
};
const pagesOf = () => new LivePages({ client: () => 'test', port: () => 0 });

/** Projekt s vlastním stylem (vymyšlená data) – přímo jádrem, jako by ho uložil web. */
function editorWith(prefix: number, styles: string[]) {
  const newId = sequentialIds(prefix);
  const registry = createCoreRegistry();
  const editor = new Editor(createEmptyProject(newId, `Vzor ${prefix}`), { registry, newId });
  for (const name of styles) editor.execute('style.create', { name, preset: 'project' });
  return { editor, registry };
}
const writeSource = (path: string, prefix: number, styles: string[]) =>
  writeFileSync(path, serializeProject(editorWith(prefix, styles).editor.model));
const styleNames = (path: string) => {
  const r = parseProject(readFileSync(path, 'utf8'));
  return r.ok ? Object.values(r.model.display.styles).map((s) => s.name) : [];
};

describe(P, () => {
  it(`${P}: styl z jiného projektu na disku – nanečisto nic nezmění, naostro jeden krok Zpět`, async () => {
    const dir = tmp();
    writeSource(`${dir}/vzor.bim`, 1, ['Pro statika']);
    const r = new Router(new Bridge(), pagesOf());
    await r.callTool('project_open', { path: `${dir}/cil.bim`, create: true });
    const args = { path: `${dir}/vzor.bim`, parts: { styles: ['Pro statika'] } };

    const dry = json(await r.callTool('project_applyStandards', { ...args, dryRun: true }));
    expect(dry['dryRun']).toBe(true);
    const styles = dry.preview.parts.find((p) => p.key === 'styles');
    expect(styles?.items).toEqual([expect.objectContaining({ name: 'Pro statika', action: 'add' })]);
    await r.callTool('project_save', {});
    expect(styleNames(`${dir}/cil.bim`)).not.toContain('Pro statika');

    const done = await r.callTool('project_applyStandards', args);
    expect(done.isError).toBeFalsy();
    expect(json(done).applied.counts).toMatchObject({ add: 2 });
    await r.callTool('project_save', {});
    expect(styleNames(`${dir}/cil.bim`)).toContain('Pro statika');
    await r.callTool('history_undo', {});
    await r.callTool('project_save', {});
    expect(styleNames(`${dir}/cil.bim`)).not.toContain('Pro statika');
  });

  it(`${P}: stav šablony projektu, převzetí jejích změn a uložení nastavení projektu do šablony`, async () => {
    const dir = tmp();
    const tpl = `${dir}/sablony`;
    const store = new TemplateStore(diskPlatform(tpl));
    const r = new Router(new Bridge(), pagesOf());
    writeSource(`${dir}/vzor.bim`, 1, []);
    await r.callTool('project_open', { path: `${dir}/vzor.bim` });
    const saved = json(await r.callTool('template_saveAs', { name: 'Kancelář', dir: tpl }));
    await r.callTool('project_newFromTemplate', {
      path: `${dir}/dum.bim`,
      templateId: saved.id,
      dir: tpl,
    });
    expect(json(await r.callTool('project_templateStatus', { dir: tpl }))).toMatchObject({
      linked: true,
      newer: false,
      changes: [],
    });

    // Šablona dostane novou verzi s dalším stylem (jako by ji uložil kolega).
    const old = await store.read(saved.id);
    if (!old.ok) throw new Error(old.error);
    const next = new Editor(old.template.project, {
      registry: createCoreRegistry(),
      newId: sequentialIds(7),
    });
    next.execute('style.create', { name: 'Pro statika', preset: 'project' });
    await store.save(next.model, { name: 'Kancelář', replaceId: saved.id });
    const status = json(await r.callTool('project_templateStatus', { dir: tpl }));
    expect(status).toMatchObject({ linked: true, newer: true });
    expect(status.changes).toContainEqual(expect.objectContaining({ name: 'Pro statika', state: 'new' }));
    const applied = await r.callTool('project_applyStandards', {
      templateId: saved.id,
      parts: status.update,
      dir: tpl,
    });
    expect(applied.isError).toBeFalsy();
    expect(json(await r.callTool('project_templateStatus', { dir: tpl }))).toMatchObject({
      newer: false,
      changes: [],
    });

    // Obrácený směr: styl, který má jen projekt, jde do šablony jako nová verze.
    writeSource(`${dir}/jiny.bim`, 3, ['Prezentace']);
    await r.callTool('project_applyStandards', {
      path: `${dir}/jiny.bim`,
      parts: { styles: ['Prezentace'] },
    });
    const dry = json(
      await r.callTool('template_update', { parts: { styles: ['Prezentace'] }, dryRun: true, dir: tpl }),
    );
    expect(dry.report.counts).toMatchObject({ add: 2 });
    // Shodné položky se jen spočítají, nevypisují (u domu přes 60 000 znaků odpovědi).
    expect(JSON.stringify(dry).length).toBeLessThan(4000);
    expect(JSON.stringify(dry)).not.toMatch(/"action":"same"/);
    const up = json(await r.callTool('template_update', { parts: { styles: ['Prezentace'] }, dir: tpl }));
    expect(up).toMatchObject({ id: saved.id, version: 3 });
    const file = parseTemplate(readFileSync(`${tpl}/${saved.id}.bimtpl`, 'utf8'));
    expect(file.ok && Object.values(file.template.project.display.styles).map((s) => s.name)).toContain(
      'Prezentace',
    );
    expect(json(await r.callTool('project_templateStatus', { dir: tpl }))).toMatchObject({
      templateRef: { version: 3 },
      newer: false,
      changes: [],
    });
  });

  it(`${P}: zdroj je buď templateId, nebo path; chybný soubor a vestavěná šablona se odmítnou`, async () => {
    const dir = tmp();
    const r = new Router(new Bridge(), pagesOf());
    const none = await r.callTool('project_applyStandards', { path: `${dir}/x.bim` });
    expect(json(none)['error']).toMatchObject({ code: 'no-project' });
    await r.callTool('project_open', { path: `${dir}/cil.bim`, create: true });
    const code = async (name: string, args: Record<string, unknown>) =>
      json(await r.callTool(name, { dir: `${dir}/sablony`, ...args }))['error']?.message;
    expect(await code('project_applyStandards', {})).toMatch(/buď templateId.*nebo path/);
    expect(await code('project_applyStandards', { path: `${dir}/neni.bim` })).toMatch(/neexistuje/);
    writeFileSync(`${dir}/spatny.bim`, '{nesmysl');
    expect(await code('project_applyStandards', { path: `${dir}/spatny.bim` })).toMatch(/není to JSON/);
    expect(await code('project_templateStatus', {})).toMatch(/nevznikl ze šablony/);
    expect(await code('template_update', { templateId: 'builtin-zakladni' })).toMatch(/Vestavěnou šablonu/);
    // Vestavěná šablona jako zdroj jde.
    const ok = await r.callTool('project_applyStandards', { templateId: 'builtin-dum', dryRun: true });
    expect(ok.isError).toBeFalsy();
  });

  it(`${P}: v otevřeném programu čte zdroj most z disku a sloučení udělá stránka (krok „AI: …“)`, async () => {
    const dir = tmp();
    writeSource(`${dir}/vzor.bim`, 1, ['Pro statika']);
    const pages = pagesOf();
    const { editor, registry } = editorWith(2, []);
    const ai = new AiSession(editor.model, {
      registry,
      editor,
      stepPrefix: 'AI: ',
      toolset: [...STAIR_TOOLSET, ...STANDARDS_CORE_TOOLS],
    });
    let toBridge: (t: string) => void = () => {};
    const socket: PageSocket = {
      send: (text) => {
        const m = parseBridgeMessage(text);
        if (m?.type !== 'call') return;
        const reply = ai.call(m.tool, m.args);
        queueMicrotask(() => toBridge(JSON.stringify({ type: 'reply', id: m.id, ...reply })));
      },
      close: () => {},
      onMessage: (fn) => (toBridge = fn),
      onClose: () => {},
    };
    pages.attach(socket);
    toBridge(
      JSON.stringify({
        type: 'hello',
        protocol: LIVE_PROTOCOL_VERSION,
        appVersion: 'test',
        schemaVersion: 1,
        projectName: 'Dům',
        url: 'http://localhost:5173/BIM-light/',
        busy: false,
      }),
    );
    const r = new Router(new Bridge(), pages);
    await r.callTool('app_use', {});
    const done = await r.callTool('project_applyStandards', {
      path: `${dir}/vzor.bim`,
      parts: { styles: ['Pro statika'] },
    });
    expect(done.isError).toBeFalsy();
    expect(Object.values(editor.model.display.styles).map((s) => s.name)).toContain('Pro statika');
    expect(editor.history.at(-1)).toBe('AI: Převzít nastavení');
    const up = await r.callTool('template_update', {});
    expect(json(up)['error']).toMatchObject({ code: 'live' });
  });
});
