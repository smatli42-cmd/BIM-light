// Přejímka PM3 (navrh-pdf-podklad 5): pdf_outlines, pdf_facts a odkaz $sheet v příkazu přes Router mostu nad
// vymyšleným výkresem pultu s lamelami (test-pdf-pm3.ts). Měřítko 1:25, deska 3000 × 1700, oblouk R 1000.
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { Bridge, type McpResult } from '../bridge.ts';
import { LivePages } from '../live-pages.ts';
import { Router } from '../router.ts';
import { makePdf, rect } from './test-pdf.ts';
import { pultPm3Shapes } from './test-pdf-pm3.ts';

const P = 'navrh-pdf-podklad 5 / PM3';
const dir = mkdtempSync(join(tmpdir(), 'bim-pdf-pm3-'));
afterAll(() => rmSync(dir, { recursive: true, force: true }));

type Obj = Record<string, unknown>;
const json = (r: McpResult): Obj => {
  const t = r.content.find((c) => c.type === 'text');
  return JSON.parse(t && t.type === 'text' ? t.text : '{}') as Obj;
};
interface Outline {
  id: number;
  points: number[][];
  bulges: number[];
  arcs?: { r: number; sweep: number }[];
  box: { x0: number; y0: number; x1: number; y1: number };
}

let router: Router;
let sheet: string;
beforeAll(async () => {
  const path = join(dir, 'pult-pm3.pdf');
  writeFileSync(path, await makePdf(pultPm3Shapes(), { layers: true }));
  router = new Router(new Bridge(), new LivePages({ client: () => 'test', port: () => 0 }));
  sheet = json(await router.callTool('pdf_open', { path }))['sheet'] as string;
});
const outlines = async (args: Obj) =>
  json(await router.callTool('pdf_outlines', { sheet, region: 'R1', ...args }));

describe(`${P}: pdf_outlines`, () => {
  it(`${P} přejímka 1: obrys desky = rovný úsek, oblouk R 1000, rovný úsek – i přes T-styky lamel`, async () => {
    const o = await outlines({ frame: { scale: 25, origin: { x: 30, y: 180 } }, limit: 3 });
    const desk = (o['outlines'] as Outline[])[0]!;
    // PDF nese souřadnice na 4 desetinná místa bodu: odchylka do 0,1 mm skutečných.
    expect(desk.points.map((p) => p.map((v) => Math.round(v) + 0))).toEqual([
      [0, 0],
      [2000, 0],
      [3000, 1000],
      [3000, 1700],
      [0, 1700],
    ]);
    expect(desk.bulges.map((b) => Math.round(b * 1e4) / 1e4)).toEqual([0, 0.4142, 0, 0, 0]);
    expect(desk.arcs?.map((a) => [Math.round(a.r), a.sweep])).toEqual([[1000, 90]]);
  });

  it(`${P} přejímka 2: bod at uvnitř desky vrátí tentýž obrys`, async () => {
    const all = (await outlines({}))['outlines'] as Outline[];
    const at = (await outlines({ at: { x: 100, y: 230 } }))['outlines'] as Outline[];
    expect(at).toHaveLength(1);
    expect(at[0]).toEqual(all[0]);
  });
});

describe(`${P}: pdf_facts`, () => {
  it(`${P} přejímka 3: tloušťka desky 25, řada lamel po 80, legenda v řádcích a vazby oblastí`, async () => {
    const f = json(await router.callTool('pdf_facts', { sheet }));
    const regions = f['regions'] as Obj[];
    const by = (kind: string) => regions.find((r) => r['kind'] === kind)!;
    const section = by('section')['parallels'] as { distance: number }[];
    expect(section.map((p) => p.distance)).toContain(25);
    for (const kind of ['plan', 'elevation']) {
      const row = (by(kind)['rows'] as { count: number; pitch: number }[])[0];
      expect([kind, row?.count, row?.pitch]).toEqual([kind, 14, 80]);
    }
    expect(by('legend')['rows']).toEqual([
      ['1', 'Deska', 'MDF 25 mm'],
      ['2', 'Lamela', 'dub 20 x 40'],
      ['3', 'Bok', 'MDF 50 mm'],
    ]);
    const links = (f['links'] as Obj[]).map((l) => [l['by'], l['axis'] ?? l['mark'], l['width'] ?? null]);
    expect(links).toEqual([
      ['width', 'x', 3000],
      ['mark', 'A', null],
    ]);
  });
});

interface Edges {
  boards: { id: string; orientation: string; edges: { length: number; arc: boolean }[] }[];
}
async function cabinetTop() {
  const path = join(dir, `pult-${Math.random().toString(36).slice(2)}.bim`);
  json(await router.callTool('project_open', { path, create: true, sample: 'a3d' }));
  const run = async (name: string, args: Obj) => router.callTool('command_run', { name, args });
  const cabinetId = (json(await run('cabinet.list', {})) as unknown as { id: string }[])[0]!.id;
  const edges = async () => json(await run('cabinet.boardEdges', { cabinetId })) as unknown as Edges;
  const top = (await edges()).boards.filter((b) => b.orientation === 'flat').at(-1)!;
  return { run, cabinetId, boardId: top.id, edges };
}

describe(`${P}: odkaz $sheet`, () => {
  it(`${P} přejímka 4: cabinet.setBoardOutline s $sheet položí desku přesně na obrys a vrátí resolved`, async () => {
    const { run, cabinetId, boardId, edges } = await cabinetTop();
    const ref = { $sheet: { sheet, region: 'R1', at: { x: 100, y: 230 } } };
    const r = await run('cabinet.setBoardOutline', { cabinetId, boardId, contour: ref });
    expect(r.isError).toBeFalsy();
    const resolved = json(r)['resolved'] as { outline: number; size: { w: number; h: number } }[];
    expect(resolved.map((x) => [x.outline, Math.round(x.size.w), Math.round(x.size.h)])).toEqual([
      [1, 3000, 1700],
    ]);
    const board = (await edges()).boards.find((b) => b.id === boardId)!;
    expect(board.edges.map((e) => [Math.round(e.length), e.arc]).sort()).toEqual(
      [
        [2000, false],
        [1571, true],
        [700, false],
        [3000, false],
        [1700, false],
      ].sort(),
    );
  });

  it(`${P} přejímka 5: neznámý obrys = chyba s rozsahem čísel, nic se nezapíše`, async () => {
    const { run, cabinetId, boardId, edges } = await cabinetTop();
    const before = await edges();
    const ref = { $sheet: { sheet, region: 'R1', outline: 99 } };
    const r = await run('cabinet.setBoardOutline', { cabinetId, boardId, contour: ref });
    expect(r.isError).toBe(true);
    expect(JSON.stringify(r.content)).toMatch(/Obrys 99 neexistuje, oblast R1 má obrysy 1–\d+/);
    expect(await edges()).toEqual(before);
  });

  it('fronta-nalezu-2 PM5-9: $sheet přijme at a frame.origin i jako [x, y]; chybný bod řekne proč', async () => {
    const { run, cabinetId, boardId } = await cabinetTop();
    const ref = { $sheet: { sheet, region: 'R1', at: [100, 230], frame: { scale: 25, origin: [0, 0] } } };
    const r = await run('cabinet.setBoardOutline', { cabinetId, boardId, contour: ref });
    expect(r.isError).toBeFalsy();
    const bad = { $sheet: { sheet, region: 'R1', at: [100] } };
    const e = await run('cabinet.setBoardOutline', { cabinetId, boardId, contour: bad });
    expect(e.isError).toBe(true);
    expect(JSON.stringify(e.content)).toMatch(/\$sheet\.at musí být bod \{x, y\} nebo \[x, y\] v mm papíru/);
  });

  it('fronta-nalezu-2 PM5-5 / PM5-6: odpověď říká hladiny obrysů; hidden přidá čárkované díly s příznakem', async () => {
    const r = await outlines({ limit: 1 });
    expect(r['layers']).toEqual({ used: ['NABYTEK'], others: [] });
    const path = join(dir, 'pult-pm5-skryte.pdf');
    const dashed = { layer: 'NABYTEK', color: '#0000ff', dash: [2, 1], path: rect(40, 200, 40, 40) };
    writeFileSync(path, await makePdf([...pultPm3Shapes(), dashed], { layers: true }));
    const s2 = json(await router.callTool('pdf_open', { path }))['sheet'] as string;
    const call = async (a: Obj) =>
      json(await router.callTool('pdf_outlines', { sheet: s2, region: 'R1', limit: 200, ...a }));
    const plain = await call({});
    const h = await call({ hidden: true });
    expect(h['total']).toBe((plain['total'] as number) + 1);
    const hid = (h['outlines'] as (Outline & { hidden?: boolean })[]).filter((o) => o.hidden);
    expect(hid).toHaveLength(1);
    expect(hid[0]?.id).toBe(h['total']);
    expect(hid[0]?.box).toMatchObject({ x0: 40, x1: 80 });
  });
});
