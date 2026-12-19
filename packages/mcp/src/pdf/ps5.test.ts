// Přejímka PS5 (navrh-p2b-sablony 2, 6.3): obrys dílu vlastní šablony z výkresu PDF odkazem $sheet přes Router
// mostu (command_run itemTemplate.create) nad vymyšleným půdorysem 1:10 (test-pdf-ps5.ts).
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { Bridge, type McpResult } from '../bridge.ts';
import { INSTRUCTIONS, ITEM_TEMPLATE_GUIDE } from '../instructions.ts';
import { LivePages } from '../live-pages.ts';
import { Router } from '../router.ts';
import { makePdf } from './test-pdf.ts';
import { deskPs5Shapes } from './test-pdf-ps5.ts';

const P = 'navrh-p2b-sablony / PS5';
const dir = mkdtempSync(join(tmpdir(), 'bim-pdf-ps5-'));
afterAll(() => rmSync(dir, { recursive: true, force: true }));

type Obj = Record<string, unknown>;
const json = (r: McpResult): Obj => {
  const t = r.content.find((c) => c.type === 'text');
  return JSON.parse(t && t.type === 'text' ? t.text : '{}') as Obj;
};

let router: Router;
let sheet: string;
let region: string;
beforeAll(async () => {
  const path = join(dir, 'deska-ps5.pdf');
  writeFileSync(path, await makePdf(deskPs5Shapes(), { layers: true }));
  router = new Router(new Bridge(), new LivePages({ client: () => 'test', port: () => 0 }));
  const opened = json(await router.callTool('pdf_open', { path }));
  sheet = opened['sheet'] as string;
  const regions = opened['regions'] as { id: string; kind?: string }[];
  region = (regions.find((r) => r.kind === 'plan') ?? regions[0])!.id;
  json(await router.callTool('project_open', { path: join(dir, 'p.bim'), create: true }));
});

const run = (name: string, args: Obj) => router.callTool('command_run', { name, args });
/** Psací stůl: deska z obrysu výkresu (osa z, přesně), tloušťka 30 ve výšce 720. */
const table = (contour: unknown) => ({
  name: `Stůl z výkresu ${Math.random().toString(36).slice(2, 6)}`,
  markPrefix: 'ST',
  function: 'furniture',
  mounts: ['free'],
  params: [{ key: 'výška', label: 'Výška', unit: 'mm', default: 750, min: 700, max: 800 }],
  roles: [{ key: 'top', label: 'Deska' }],
  parts: [
    {
      id: 'd',
      name: 'Deska',
      role: 'top',
      shape: { kind: 'extrusion', axis: 'z', fit: 'exact', contour },
      ...{ x: '0', y: '0', z: 'výška - 30', dz: '30' },
    },
  ],
});
const ref = (at: number[], r = region) => ({ $sheet: { sheet, region: r, at } });

describe(`${P}: obrys z výkresu PDF ($sheet)`, () => {
  it(`${P} / 4: deska se zaobleným čelem – obálka přesně, oblouky zůstanou, čelo vpředu, resolved`, async () => {
    const r = await run('itemTemplate.create', { definition: table(ref([90, 175])) });
    expect(r.isError).toBeFalsy();
    const out = json(r);
    const resolved = out['resolved'] as { size: { w: number; h: number } }[];
    expect(resolved.map((x) => [Math.round(x.size.w), Math.round(x.size.h)])).toEqual([[1000, 500]]);
    const id = (out['created'] as string[])[0];
    const ev = json(await run('itemTemplate.evaluate', { id }));
    const env = ev['envelope'] as { w: number; d: number; h: number };
    expect([env.w, env.d, env.h].map((v) => Math.abs(v - Math.round(v)) <= 0.5 && Math.round(v))).toEqual([
      1000, 500, 750,
    ]);
    const t = json(await run('itemTemplate.get', { id }));
    const c = ((t['parts'] as Obj[])[0]!['shape'] as Obj)['contour'] as {
      points: number[][];
      bulges: number[];
    };
    const arcs = c.bulges.flatMap((b, i) => (b !== 0 ? [i] : []));
    expect(arcs).toHaveLength(2);
    // Čelo bylo dole na listu: v šabloně jsou oblouky u přední hrany (y = hloubka), záda u y = 0.
    for (const i of arcs) expect(c.points[i]![1]).toBeGreaterThanOrEqual(399);
    expect(Math.min(...c.points.map((p) => p[1]!))).toBeCloseTo(0, 0);
  });

  it(`${P} / 5: obrys s otvorem – šablona se uloží s upozorněním, že otvor se nevyřízne`, async () => {
    const r = await run('itemTemplate.create', { definition: table(ref([190, 155], 'R2')) });
    expect(r.isError).toBeFalsy();
    expect(JSON.stringify(json(r)['notes'])).toContain('otvor se nevynechává');
  });

  it(`${P} / 6: chybný odkaz (list není otevřený, obrys neexistuje) = sheet-ref, nic se nezapíše`, async () => {
    const count = async () => (json(await run('item.templates', {})) as unknown as unknown[]).length;
    const before = await count();
    const noSheet = { $sheet: { sheet: 'nic', region, at: [90, 175] } };
    const a = await run('itemTemplate.create', { definition: table(noSheet) });
    const b = await run('itemTemplate.create', {
      definition: table({ $sheet: { sheet, region, outline: 99 } }),
    });
    for (const r of [a, b]) {
      expect(r.isError).toBe(true);
      expect(JSON.stringify(r.content)).toContain('sheet-ref');
    }
    expect(await count()).toBe(before);
  });
});

describe(`${P}: pokyny pro AI`, () => {
  it(`${P} / 7: odstavec Vlastní kus nábytku – postup, tři kola oprav, míry z fotky nevymýšlet`, () => {
    expect(INSTRUCTIONS).toContain(ITEM_TEMPLATE_GUIDE);
    expect(ITEM_TEMPLATE_GUIDE).toMatch(
      /itemTemplate\.language.*itemTemplate\.evaluate.*itemTemplate\.flex.*ai_batch begin.*itemTemplate\.create.*item\.place.*app_capture.*commit/s,
    );
    expect(ITEM_TEMPLATE_GUIDE).toMatch(/Nejvýš tři kola oprav/);
    expect(ITEM_TEMPLATE_GUIDE).toMatch(/Z fotky míry nevymýšlej/);
  });
});
