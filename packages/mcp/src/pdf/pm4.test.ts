// Přejímka PM4 (navrh-pdf-podklad 6.2, část 9): pdf_compare přes Router mostu – obrysy dílů modelu
// (element.outline2d) proti vymyšlenému výkresu pultu (test-pdf-pm4.ts), měřítko 1:25.
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { Bridge, type McpResult } from '../bridge.ts';
import { LivePages } from '../live-pages.ts';
import { Router } from '../router.ts';
import { buildPm4Counter, partIds, type RunFn } from './test-counter-pm4.ts';
import { makePdf } from './test-pdf.ts';
import { PM4_PLAN, PM4_VIEW, pultPm4Shapes } from './test-pdf-pm4.ts';

const P = 'navrh-pdf-podklad 6.2 / PM4';
const dir = mkdtempSync(join(tmpdir(), 'bim-pdf-pm4-'));
afterAll(() => rmSync(dir, { recursive: true, force: true }));

type Obj = Record<string, unknown>;
const json = (r: McpResult): Obj => {
  const t = r.content.find((c) => c.type === 'text');
  return JSON.parse(t && t.type === 'text' ? t.text : '{}') as Obj;
};
interface Pair {
  partId: string;
  name: string;
  outlineId: number;
  maxDev: number;
  ok: boolean;
}
interface Compare {
  match: boolean;
  maxDev: number;
  pairs: Pair[];
  missing: { outlineId: number; size: string }[];
  extra: { name: string }[];
  worst: string | null;
}

let router: Router;
let sheet: string;
beforeAll(async () => {
  const path = join(dir, 'pult-pm4.pdf');
  writeFileSync(path, await makePdf(pultPm4Shapes(), { layers: true }));
  router = new Router(new Bridge(), new LivePages({ client: () => 'test', port: () => 0 }));
  sheet = json(await router.callTool('pdf_open', { path }))['sheet'] as string;
});

async function counter() {
  const path = join(dir, `pult-${Math.random().toString(36).slice(2)}.bim`);
  json(await router.callTool('project_open', { path, create: true }));
  const run: RunFn = async (name, args) => {
    const r = await router.callTool('command_run', { name, args });
    if (r.isError) throw new Error(`${name}: ${JSON.stringify(r.content)}`);
    return json(r);
  };
  return { run, cabinetId: await buildPm4Counter(run) };
}
const PLAN = { region: 'R1', view: 'plan', frame: { scale: 25, origin: PM4_PLAN } };
const FRONT = { region: 'R2', view: 'front', frame: { scale: 25, origin: PM4_VIEW } };
const compare = async (cabinetId: string, where: Obj, more: Obj = {}) => {
  const r = await router.callTool('pdf_compare', { sheet, elementIds: [cabinetId], ...where, ...more });
  if (r.isError) throw new Error(JSON.stringify(r.content));
  return json(r) as unknown as Compare;
};

describe(`${P}: pdf_compare`, () => {
  it(`${P} přejímka 1: postavený pult – každý díl ≤ 1 mm, nic nechybí (půdorys i pohled zepředu)`, async () => {
    const { cabinetId } = await counter();
    for (const where of [PLAN, FRONT]) {
      const r = await compare(cabinetId, where);
      expect(r.missing).toEqual([]);
      expect(r.extra).toEqual([]);
      expect(r.maxDev).toBeLessThanOrEqual(1);
      expect(r.match).toBe(true);
      expect(r.worst).toBeNull();
    }
    expect((await compare(cabinetId, PLAN)).pairs).toHaveLength(15);
    expect((await compare(cabinetId, FRONT)).pairs).toHaveLength(17);
  });

  it(`${P} přejímka 2: bok posunutý o 40 mm hlášený slovy s hranou výkresu; po opravě odchylka 0`, async () => {
    const { run, cabinetId } = await counter();
    const boardId = (await partIds(run, cabinetId)).get('bok levý');
    await run('cabinet.setBoard', { cabinetId, boardId, x: -40 });
    const bad = await compare(cabinetId, FRONT);
    expect(bad.worst).toBe('bok levý vlevo 40 mm (hrana 1)');
    expect(bad.pairs.find((p) => p.name === 'bok levý')).toMatchObject({ maxDev: 40, ok: false });
    await run('cabinet.setBoard', { cabinetId, boardId, x: 0 });
    const fixed = await compare(cabinetId, FRONT);
    expect(fixed.pairs.find((p) => p.name === 'bok levý')?.maxDev).toBeLessThanOrEqual(0.1);
    expect(fixed.worst).toBeNull();
  });

  it(`${P} přejímka 3: smazané lamely – missing drží 14 obrysů lamel výkresu`, async () => {
    const { run, cabinetId } = await counter();
    const ids = await partIds(run, cabinetId);
    const slats = [...ids].filter(([n]) => n.startsWith('lamela')).map(([, id]) => id);
    await run('cabinet.deleteBoards', { cabinetId, boardIds: slats });
    for (const where of [PLAN, FRONT]) {
      const r = await compare(cabinetId, where);
      expect(r.missing).toHaveLength(14);
      expect(new Set(r.missing.map((m) => m.size))).toEqual(
        new Set([where === PLAN ? '20 × 40' : '20 × 650']),
      );
      expect(r.match).toBe(false);
    }
  });

  it(`${P}: bez otevřeného listu nebo s neznámým prvkem = chyba s nápovědou`, async () => {
    const { cabinetId } = await counter();
    const noSheet = await router.callTool('pdf_compare', {
      sheet: 'pdf-nic',
      elementIds: [cabinetId],
      ...FRONT,
    });
    expect(JSON.stringify(noSheet.content)).toMatch(/není otevřený/);
    const noEl = await router.callTool('pdf_compare', { sheet, elementIds: ['nic'], ...FRONT });
    expect(noEl.isError).toBe(true);
  });
});
