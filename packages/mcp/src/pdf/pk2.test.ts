// Druhý test obslužného pultu (fronta-nalezu-2 PK2-1, PK2-2): selhané nebo prázdné porovnání je „neověřeno“,
// ne shoda; překryv výřezu PDF s obrysy dílů modelu ve stejném měřítku; pravidla čtení výkresu v pokynech
// mostu. Vymyšlený výkres pultu PM4 (test-pdf-pm4.ts), měřítko 1:25.
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { Bridge, type McpResult } from '../bridge.ts';
import { GUIDES } from '../guides.ts';
import { LivePages } from '../live-pages.ts';
import { Router } from '../router.ts';
import { buildPm4Counter, type RunFn } from './test-counter-pm4.ts';
import { makePdf } from './test-pdf.ts';
import { PM4_PLAN, PM4_VIEW, pultPm4Shapes } from './test-pdf-pm4.ts';

const P = 'fronta-nalezu-2';
const dir = mkdtempSync(join(tmpdir(), 'bim-pdf-pk2-'));
afterAll(() => rmSync(dir, { recursive: true, force: true }));

type Obj = Record<string, unknown>;
const json = (r: McpResult): Obj => {
  const t = r.content.find((c) => c.type === 'text');
  return JSON.parse(t && t.type === 'text' ? t.text : '{}') as Obj;
};

let router: Router;
let sheet: string;
let cabinetId: string;
beforeAll(async () => {
  const pdf = join(dir, 'pult-pk2.pdf');
  writeFileSync(pdf, await makePdf(pultPm4Shapes(), { layers: true }));
  router = new Router(new Bridge(), new LivePages({ client: () => 'test', port: () => 0 }));
  sheet = json(await router.callTool('pdf_open', { path: pdf }))['sheet'] as string;
  json(await router.callTool('project_open', { path: join(dir, 'pult.bim'), create: true }));
  const run: RunFn = async (name, args) => json(await router.callTool('command_run', { name, args }));
  cabinetId = await buildPm4Counter(run, {});
});
const FRONT = { region: 'R2', view: 'front', frame: { scale: 25, origin: PM4_VIEW } };
const PLAN = { region: 'R1', view: 'plan', frame: { scale: 25, origin: PM4_PLAN } };

describe(`${P}: kontrola mostu po druhém testu pultu (PK2)`, () => {
  it(`${P} PK2-1: prvek, který neexistuje – výsledek „neověřeno“ s důvodem, ne shoda`, async () => {
    const r = json(await router.callTool('pdf_compare', { sheet, elementIds: ['nic'], ...FRONT }));
    expect(r['verdict']).toBe('unverified');
    expect(String(r['reason'])).not.toBe('');
    expect(r['match']).not.toBe(true);
  });

  it(`${P} PK2-1: výběr obrysů, ve kterém nic není – 0 párů = „neověřeno“`, async () => {
    const args = { sheet, elementIds: [cabinetId], ...FRONT, outlines: [999999] };
    const r = json(await router.callTool('pdf_compare', args));
    expect(r['verdict']).toBe('unverified');
    expect(r['match']).toBe(false);
  });

  it(`${P} PK2-1: správný model – verdict ok, shoda jako dřív`, async () => {
    const r = json(await router.callTool('pdf_compare', { sheet, elementIds: [cabinetId], ...PLAN }));
    expect(r['verdict']).toBe(r['match'] ? 'ok' : 'differs');
    expect((r['pairs'] as unknown[]).length).toBeGreaterThan(0);
  });

  it(`${P} PK2-1: pdf_overlay – obrázek výřezu s obrysy dílů a legenda po dílech`, async () => {
    const r = await router.callTool('pdf_overlay', { sheet, elementIds: [cabinetId], ...FRONT });
    expect(r.isError).toBeFalsy();
    expect(r.content.some((c) => c.type === 'image')).toBe(true);
    const o = json(r);
    const parts = o['parts'] as { n: number; name: string; status: string }[];
    expect(parts.length).toBeGreaterThan(10);
    expect(parts.filter((p) => p.status === 'ok').length).toBeGreaterThan(0);
    expect(parts.map((p) => p.n)).toEqual(parts.map((_, i) => i + 1));
    expect(o['verdict']).toBeDefined();
  });

  it(`${P} PK2-2: pokyny mostu – dva pohledy na díl, rozpor detailu s celkem hlásit, neověřeno není shoda`, () => {
    expect(GUIDES.pdf.text).toMatch(/dvou pohledů/);
    expect(GUIDES.pdf.text).toMatch(/přednost (má )?řez/);
    expect(GUIDES.pdf.text).toMatch(/unverified/);
    expect(GUIDES.pdf.text).toMatch(/pdf_overlay/);
  });
});
