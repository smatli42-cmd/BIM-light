// Přejímka PM2 (navrh-pdf-podklad 4.4, 5): pdf_dims, měřítko v pdf_open a rámec v pdf_query přes Router mostu
// nad vymyšleným výkresem stolu 1:20 (test-pdf-pm2.ts) a pultu 1:25 z PM1 (test-pdf.ts).
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { Bridge, type McpResult } from '../bridge.ts';
import { LivePages } from '../live-pages.ts';
import { GUIDES } from '../guides.ts';
import { Router } from '../router.ts';
import { makePdf, pultShapes, type Shape } from './test-pdf.ts';
import { stulShapes } from './test-pdf-pm2.ts';

const P = 'navrh-pdf-podklad 5 / PM2';
const dir = mkdtempSync(join(tmpdir(), 'bim-pdf-pm2-'));
afterAll(() => rmSync(dir, { recursive: true, force: true }));

const router = () => new Router(new Bridge(), new LivePages({ client: () => 'test', port: () => 0 }));
const json = (r: McpResult): Record<string, unknown> => {
  const t = r.content.find((c) => c.type === 'text');
  return JSON.parse(t && t.type === 'text' ? t.text : '{}') as Record<string, unknown>;
};
type Dim = { id: string; value: number; measured: number; real: number; diff: number; ok: boolean };
type Report = {
  region: string;
  scale: number;
  source: string;
  summary: string;
  candidates: { scale: number; agree: number; total: number; evidence: string[] }[];
  dims: (Dim & { at: number[]; edge?: { length: number } })[];
  questions: { id: string; text: string }[];
  cursor?: string;
};

/** Otevře vymyšlený list a vrátí router s id listu. */
async function open(name: string, shapes: Shape[] = stulShapes()) {
  const path = join(dir, name);
  writeFileSync(path, await makePdf(shapes, { layers: true }));
  const r = router();
  const o = json(await r.callTool('pdf_open', { path }));
  const dims = async (args: Record<string, unknown> = {}) =>
    json(await r.callTool('pdf_dims', { sheet: o['sheet'], ...args }));
  return { r, o, sheet: o['sheet'], dims };
}

describe(`${P}: měřítko a kóty`, () => {
  it(`${P} přejímka 1: pdf_open nese u oblasti měřítko ověřené kótami, razítko bez měřítka`, async () => {
    const { o } = await open('stul-1.pdf');
    const regions = o['regions'] as { id: string; kind: string; title: string; scale?: object }[];
    expect(regions.map((x) => [x.kind, x.title, x.scale])).toEqual([
      [
        'plan',
        'PUDORYS',
        { scale: 20, source: 'kóty', summary: '1:20 z kót · 3 souhlasí, 1 nesouhlasí (D3 o 50 mm)' },
      ],
      ['elevation', 'POHLED A', { scale: 20, source: 'kóty', summary: '1:20 z kót · 2 souhlasí' }],
      ['title', 'Zakazka: Psaci stul', undefined],
    ]);
  });

  it(`${P} přejímka 2: kandidát měřítka s důkazy; kóta měří vzdálenost značek; nesouhlasící kóta je otázka`, async () => {
    const { dims } = await open('stul-2.pdf');
    const [plan] = (await dims({ region: 'R1' }))['regions'] as Report[];
    expect(plan?.candidates[0]).toEqual({
      scale: 20,
      agree: 3,
      total: 4,
      evidence: ['kóty 3/4 souhlasí', 'text „Meritko 1:20“ na listu'],
    });
    expect(plan?.dims.map((d) => [d.id, d.value, d.measured, d.real, d.ok])).toEqual([
      ['D1', 800, 40, 800, true],
      ['D2', 600, 30, 600, true],
      ['D3', 1050, 50, 1000, false],
      ['D4', 1600, 80, 1600, true],
    ]);
    expect(plan?.dims[3]?.edge?.length).toBe(1600);
    expect(plan?.questions).toEqual([
      { id: 'D3', text: 'kóta 1 050 měří 1 000 při 1:20 (rozdíl 50 mm)', at: [95, 142] },
    ]);
  });

  it(`${P} přejímka 3: rámec ověří zvoleným měřítkem a polohy kót dá v mm rámce`, async () => {
    const { dims } = await open('stul-3.pdf');
    const frame = { scale: 25, origin: { x: 40, y: 150 } };
    const [plan] = (await dims({ region: 'R1', frame }))['regions'] as Report[];
    expect(plan).toMatchObject({ scale: 25, source: 'rámec' });
    expect(plan?.questions).toHaveLength(4);
    // D2 (600): poloha u textu kóty (x 55, y ≈ 142 mm papíru) přepočtená od rohu desky × 25.
    expect(plan?.dims[1]?.at).toEqual([375, -198.8]);
  });

  it(`${P} přejímka 4: pdf_query s rámcem vrátí obrys desky ve skutečných mm od rohu`, async () => {
    const { r, sheet } = await open('stul-4.pdf');
    const q = json(
      await r.callTool('pdf_query', {
        sheet,
        region: 'R1',
        layers: ['NABYTEK'],
        frame: { scale: 20, origin: { x: 40, y: 150 } },
      }),
    );
    const outlines = (q['items'] as { points?: number[][] }[]).map((i) =>
      (i.points ?? []).map(([x, y]) => [Math.round(x ?? 0) + 0, Math.round(y ?? 0) + 0]),
    );
    expect(outlines).toContainEqual(
      expect.arrayContaining([
        [0, 0],
        [1600, 0],
        [1600, 800],
        [0, 800],
      ]),
    );
  });

  it(`${P} přejímka 5: kóty po stránkách (limit, cursor s oblastí) a chyby vstupu`, async () => {
    const { dims } = await open('stul-5.pdf');
    const p1 = ((await dims({ region: 'R1', limit: 2 }))['regions'] as Report[])[0];
    expect(p1?.dims.map((d) => d.id)).toEqual(['D1', 'D2']);
    const p2 = ((await dims({ region: 'R1', limit: 2, cursor: p1?.cursor }))['regions'] as Report[])[0];
    expect(p2?.dims.map((d) => d.id)).toEqual(['D3', 'D4']);
    expect(p2?.cursor).toBeUndefined();
    expect((await dims({ cursor: '2' }))['error']).toMatchObject({ code: 'query' });
    expect((await dims({ region: 'R1', cursor: '' }))['error']).toMatchObject({ code: 'query' });
    expect((await dims({ region: 'R1', cursor: null }))['error']).toMatchObject({ code: 'invalid-params' });
    expect((await dims({ frame: { scale: -1 } }))['error']).toMatchObject({ code: 'query' });
    expect((await dims({ region: 'R9' }))['error']).toMatchObject({ code: 'query' });
  });

  it(`${P} přejímka 6: výkres pultu z PM1 – půdorys 1:25 z kót, pohled a řez 1:25 z textu`, async () => {
    const { dims } = await open('pult-pm2.pdf', pultShapes());
    const reports = (await dims())['regions'] as Report[];
    expect(reports.map((x) => x.summary)).toEqual([
      '1:25 z kót · 1 souhlasí',
      '1:25 z textu · 0 souhlasí',
      '1:25 z textu · 0 souhlasí',
    ]);
    expect(reports[0]?.candidates[0]?.evidence).toContain('text „PUDORYS 1:25“ v oblasti');
  });

  it(`${P} přejímka 7: pokyny mostu – pdf_dims a frame, stav rovnou, ptej se jen na nejasné`, () => {
    expect(GUIDES.pdf.text).toMatch(/pdf_dims \{region\}/);
    expect(GUIDES.pdf.text).toMatch(/frame \{scale, origin\}/);
    expect(GUIDES.pdf.text).toMatch(/Stav rovnou/);
    expect(GUIDES.pdf.text).toMatch(/ptej se jen na nejasné: kóta nesouhlasí, chybí pohled, nečitelný text/);
  });
});
