// pdf_compare po testu obslužného pultu (fronta-nalezu-2 PK-1, PK-2, PK-4): díl s otvory (panel za lamelami)
// nespadne, půdorys natočeného pultu se porovná v souřadnicích podlaží (frame.at, rotation) a výpis
// chybějících obrysů drží limit. Vymyšlený výkres pultu PM4 (test-pdf-pm4.ts), měřítko 1:25.
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { Bridge, type McpResult } from '../bridge.ts';
import { LivePages } from '../live-pages.ts';
import { Router } from '../router.ts';
import { buildPm4Counter, type RunFn } from './test-counter-pm4.ts';
import { makePdf } from './test-pdf.ts';
import { PM4_PLAN, PM4_VIEW, pultPm4Shapes } from './test-pdf-pm4.ts';

const P = 'fronta-nalezu-2';
const dir = mkdtempSync(join(tmpdir(), 'bim-pdf-pk-'));
afterAll(() => rmSync(dir, { recursive: true, force: true }));

type Obj = Record<string, unknown>;
const json = (r: McpResult): Obj => {
  const t = r.content.find((c) => c.type === 'text');
  return JSON.parse(t && t.type === 'text' ? t.text : '{}') as Obj;
};
interface Compare {
  match: boolean;
  maxDev: number;
  pairs: { name: string; ok: boolean }[];
  missing: { outlineId: number }[];
  missingMore?: number;
  extra: { name: string }[];
}

let router: Router;
let sheet: string;
beforeAll(async () => {
  const path = join(dir, 'pult-pk.pdf');
  writeFileSync(path, await makePdf(pultPm4Shapes(), { layers: true }));
  router = new Router(new Bridge(), new LivePages({ client: () => 'test', port: () => 0 }));
  sheet = json(await router.callTool('pdf_open', { path }))['sheet'] as string;
});

async function counter(place: Obj = {}) {
  const path = join(dir, `pult-${Math.random().toString(36).slice(2)}.bim`);
  json(await router.callTool('project_open', { path, create: true }));
  const run: RunFn = async (name, args) => {
    const r = await router.callTool('command_run', { name, args });
    if (r.isError) throw new Error(`${name}: ${JSON.stringify(r.content)}`);
    return json(r);
  };
  return { run, cabinetId: await buildPm4Counter(run, place) };
}
const PLAN = { region: 'R1', view: 'plan', frame: { scale: 25, origin: PM4_PLAN } };
const FRONT = { region: 'R2', view: 'front', frame: { scale: 25, origin: PM4_VIEW } };
async function compare(cabinetId: string, where: Obj, more: Obj = {}) {
  const r = await router.callTool('pdf_compare', { sheet, elementIds: [cabinetId], ...where, ...more });
  if (r.isError) throw new Error(JSON.stringify(r.content));
  return json(r) as unknown as Compare;
}

describe(`${P}: pdf_compare po testu obslužného pultu (PK)`, () => {
  it(`${P} PK-1: panel za lamelami (viditelná část s otvory) – porovnání nespadne`, async () => {
    const { run, cabinetId } = await counter();
    const panel = { name: 'zadní panel', orientation: 'front', x: 100, y: 600, z: 20 };
    await run('cabinet.addBoard', {
      cabinetId,
      role: 'carcass',
      ...{ ...panel, length: 2800, width: 700, thickness: 18 },
    });
    for (const where of [FRONT, PLAN]) {
      const r = await compare(cabinetId, where);
      expect(r.pairs.filter((p) => p.name.startsWith('lamela'))).toHaveLength(14);
    }
  });

  it(`${P} PK-2: natočený pult v podlaží – půdorys v souřadnicích podlaží sedí s frame.at a rotation`, async () => {
    const { cabinetId } = await counter({ point: { x: 5000, y: 3000 }, angle: 90 });
    const where = { ...PLAN, frame: { ...PLAN.frame, at: { x: 5000, y: 3000 }, rotation: 90 } };
    const r = await compare(cabinetId, where, { align: 'frame' });
    expect(r.maxDev).toBeLessThanOrEqual(1);
    expect(r.missing).toEqual([]);
    expect(r.match).toBe(true);
  });

  it(`${P} PK-4: smazané lamely – missing nejvýš limit, zbytek jako počet`, async () => {
    const { run, cabinetId } = await counter();
    const parts = (await run('element.outline2d', { elementIds: [cabinetId], view: 'front' }))['elements'];
    const slats = (parts as { parts: { partId: string; name: string }[] }[])[0]!.parts
      .filter((p) => p.name.startsWith('lamela'))
      .map((p) => p.partId);
    await run('cabinet.deleteBoards', { cabinetId, boardIds: slats });
    const r = await compare(cabinetId, FRONT, { limit: 5 });
    expect(r.missing).toHaveLength(5);
    expect(r.missingMore).toBe(9);
  });
});
