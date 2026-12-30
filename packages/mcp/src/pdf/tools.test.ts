// Přejímka PM1 (navrh-pdf-podklad 5): pdf_open / pdf_query / pdf_render přes Router mostu nad vymyšleným
// výkresem pultu (test-pdf.ts generuje PDF s hladinami, bez hladin a jen jako obrázek).
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { WARN_NO_VECTORS } from '@bim-light/core';
import { Bridge, type McpResult } from '../bridge.ts';
import { GUIDES } from '../guides.ts';
import { LivePages } from '../live-pages.ts';
import { Router } from '../router.ts';
import { makePdf, pultShapes, rect } from './test-pdf.ts';

const P = 'navrh-pdf-podklad 5 / PM1';
const dir = mkdtempSync(join(tmpdir(), 'bim-pdf-'));
afterAll(() => rmSync(dir, { recursive: true, force: true }));

const router = () => new Router(new Bridge(), new LivePages({ client: () => 'test', port: () => 0 }));
const json = (r: McpResult): Record<string, unknown> => {
  const t = r.content.find((c) => c.type === 'text');
  return JSON.parse(t && t.type === 'text' ? t.text : '{}') as Record<string, unknown>;
};
const write = async (name: string, o: Parameters<typeof makePdf>[1], shapes = pultShapes()) => {
  const path = join(dir, name);
  writeFileSync(path, await makePdf(shapes, o));
  return path;
};
type Layer = { name: string; role: string };
type Region = { id: string; kind: string; title: string | null };
type Item = { id: number; kind: string; color: string; r?: number; dash?: number[]; arcs?: { r: number }[] };

describe(`${P}: pdf_open`, () => {
  it(`${P} přejímka 1: hladiny s rolí a oblasti s nadpisy (půdorys, pohled, řez, razítko)`, async () => {
    const o = json(await router().callTool('pdf_open', { path: await write('pult.pdf', { layers: true }) }));
    const layers = o['layers'] as Layer[];
    expect(layers.map((l) => l.name).sort()).toEqual([
      'ELEKTRO',
      'KOTY',
      'NABYTEK',
      'OSY',
      'POHLEDY',
      'POPIS',
      'RAZITKO',
      'SRAFY',
      'STENY',
    ]);
    expect(layers.filter((l) => l.role === 'other')).toEqual([]);
    const regions = o['regions'] as Region[];
    expect(regions.map((r) => [r.kind, r.title])).toEqual([
      ['plan', 'PUDORYS 1:25'],
      ['elevation', 'POHLED 1:25'],
      ['section', 'REZ A-A 1:25'],
      ['title', 'Investor: Ukazka s.r.o.'],
    ]);
    expect(o['titleTexts']).toContain('Meritko 1:25');
  });

  it(`${P} přejímka 2: zpráva čištění – duplicita, spojené čáry, oblouk R 1000 (40 mm papíru), kružnice, čárkovaná`, async () => {
    const r = router();
    const o = json(await r.callTool('pdf_open', { path: await write('pult-2.pdf', { layers: true }) }));
    const rep = o['report'] as Record<string, number>;
    expect(rep['duplicates']).toBeGreaterThanOrEqual(1);
    expect(rep['joined']).toBeGreaterThan(0);
    expect(rep['dashed']).toBe(1);
    expect(rep['circles']).toBeGreaterThanOrEqual(1);
    const q = json(await r.callTool('pdf_query', { sheet: o['sheet'], region: 'R1', layers: ['NABYTEK'] }));
    const items = q['items'] as Item[];
    const outline = items.find((i) => i.kind === 'polyline');
    expect(outline?.arcs).toHaveLength(1);
    expect(outline?.arcs?.[0]?.r).toBeCloseTo(40, 1);
    expect(Math.abs((outline?.arcs?.[0]?.r ?? 0) - 40)).toBeLessThanOrEqual(0.04);
    expect(items.find((i) => i.kind === 'circle')?.r).toBeCloseTo(8, 2);
    expect(items.filter((i) => i.dash)).toHaveLength(1);
  });
});

describe(`${P}: pdf_query`, () => {
  it(`${P} přejímka 3: oblast + hladina = jen modré položky, odpověď < 30 kB, další stránka přes cursor`, async () => {
    const r = router();
    const sheet = json(await r.callTool('pdf_open', { path: await write('pult-3.pdf', { layers: true }) }))[
      'sheet'
    ];
    const all = await r.callTool('pdf_query', { sheet, region: 'R1', layers: ['NABYTEK'] });
    const q = json(all);
    expect(new Set((q['items'] as Item[]).map((i) => i.color))).toEqual(new Set(['#0000ff']));
    expect(JSON.stringify(all).length).toBeLessThan(30_000);
    const p1 = json(await r.callTool('pdf_query', { sheet, region: 'R1', layers: ['NABYTEK'], limit: 1 }));
    expect(p1['cursor']).toBe('1');
    const p2 = json(
      await r.callTool('pdf_query', {
        sheet,
        region: 'R1',
        layers: ['NABYTEK'],
        limit: 1,
        cursor: p1['cursor'],
      }),
    );
    expect((p2['items'] as Item[])[0]?.id).toBe((q['items'] as Item[])[1]?.id);
    const bad = json(await r.callTool('pdf_query', { sheet, layers: ['NIC'] }));
    expect(bad['error']).toMatchObject({ code: 'query' });
    expect(json(await r.callTool('pdf_query', { sheet: 'pdf-neni' }))['error']).toMatchObject({
      code: 'no-sheet',
    });
  });
});

describe(`${P}: varianty PDF a pdf_render`, () => {
  it(`${P} přejímka 4: PDF bez hladin dá hladiny „barva …“`, async () => {
    const o = json(await router().callTool('pdf_open', { path: await write('bez-hladin.pdf', {}) }));
    const names = (o['layers'] as Layer[]).map((l) => l.name);
    expect(names).toContain('barva #0000ff');
    expect(names.every((n) => n.startsWith('barva '))).toBe(true);
  });

  it(`${P} přejímka 4: PDF jen obrázek = varování „PDF bez vektorů“, pdf_render přesto funguje`, async () => {
    const r = router();
    const o = json(await r.callTool('pdf_open', { path: await write('sken.pdf', { image: true }) }));
    expect(o['warnings']).toContain(WARN_NO_VECTORS);
    const img = await r.callTool('pdf_render', { sheet: o['sheet'], maxPx: 400 });
    expect(img.content[0]).toMatchObject({ type: 'image', mimeType: 'image/png' });
    expect(json(img)).toMatchObject({ ok: true, width: 400 });
  });

  it(`${P}: pdf_render oblasti se zvýrazněním vrací PNG a měřítko pxPerMm`, async () => {
    const r = router();
    const sheet = json(await r.callTool('pdf_open', { path: await write('pult-4.pdf', { layers: true }) }))[
      'sheet'
    ];
    const ids = (
      json(await r.callTool('pdf_query', { sheet, region: 'R1', kinds: ['circle'] }))['items'] as Item[]
    ).map((i) => i.id);
    const img = await r.callTool('pdf_render', { sheet, region: 'R1', highlight: ids });
    const png = img.content[0];
    expect(png?.type === 'image' && Buffer.from(png.data, 'base64').subarray(1, 4).toString()).toBe('PNG');
    const cap = json(img);
    expect(cap).toMatchObject({ ok: true, width: 1600, highlighted: 1 });
    expect(cap['pxPerMm']).toBeCloseTo(1600 / 120, 1);
    expect(json(await r.callTool('pdf_render', { sheet, region: 'R9' }))['error']).toMatchObject({
      code: 'query',
    });
  });

  it(`${P} přejímka 5: týž soubor = totéž id, změněný soubor = nové id`, async () => {
    const r = router();
    const path = await write('zmena.pdf', { layers: true });
    const a = json(await r.callTool('pdf_open', { path }))['sheet'];
    expect(json(await r.callTool('pdf_open', { path }))['sheet']).toBe(a);
    await write('zmena.pdf', { layers: true }, [
      ...pultShapes(),
      { layer: 'NABYTEK', color: '#0000ff', path: rect(60, 60, 5, 5) },
    ]);
    expect(json(await r.callTool('pdf_open', { path }))['sheet']).not.toBe(a);
    expect(json(await r.callTool('pdf_open', { path: 'pult.pdf' }))['error']).toMatchObject({ code: 'file' });
  });
});

describe(`${P}: pokyny pro AI`, () => {
  it(`${P}: pokyny mostu vedou k pdf_open / pdf_query / pdf_render a k tabulce „co jsem přečetl“`, () => {
    expect(GUIDES.pdf.text).toMatch(/pdf_open \{path\}/);
    expect(GUIDES.pdf.text).toMatch(/pdf_query/);
    expect(GUIDES.pdf.text).toMatch(/pdf_render/);
    expect(GUIDES.pdf.text).toMatch(/co jsem přečetl/);
  });
});

describe(`${P}: odolnost (kontrola rozdílu PM1)`, () => {
  it(`${P}: page jako necelé číslo, složka místo souboru a bbox bez čísel vrátí chybu, ne výjimku`, async () => {
    const r = router();
    const path = await write('pult-chyby.pdf', { layers: true });
    expect(json(await r.callTool('pdf_open', { path, page: 1.5 }))['error']).toMatchObject({
      code: 'invalid-params',
    });
    expect(json(await r.callTool('pdf_open', { path: dir }))['error']).toMatchObject({ code: 'file' });
    const sheet = json(await r.callTool('pdf_open', { path }))['sheet'];
    const bbox = { x0: 0, y0: 0, x1: 'x', y1: 10 };
    expect(json(await r.callTool('pdf_render', { sheet, bbox }))['error']).toMatchObject({
      code: 'invalid-params',
    });
  });

  it(`${P}: prázdný, cizí a zamčený soubor řekne česky, co s ním je`, async () => {
    const open = async (name: string, body: string) => {
      writeFileSync(join(dir, name), body, 'latin1');
      const e = json(await router().callTool('pdf_open', { path: join(dir, name) }))['error'];
      return (e as { message: string }).message;
    };
    expect(await open('prazdny.pdf', '')).toMatch(/je prázdný/);
    expect(await open('cizi.pdf', '<html>404</html>')).toMatch(/není to PDF, nebo je poškozené/);
    const objects = ['<</Type/Catalog/Pages 2 0 R>>', '<</Type/Pages/Count 0/Kids[]>>'];
    const id = '<00112233445566778899aabbccddeeff>';
    const lock = `<</Filter/Standard/V 1/R 2/O<${'11'.repeat(32)}>/U<${'22'.repeat(32)}>/P -4>>`;
    const locked =
      '%PDF-1.4\n' +
      objects.map((o, i) => `${i + 1} 0 obj\n${o}\nendobj\n`).join('') +
      `trailer<</Size 3/Root 1 0 R/ID[${id}${id}]/Encrypt ${lock}>>\n%%EOF`;
    expect(await open('heslo.pdf', locked)).toMatch(/zamčený heslem/);
  });

  it(`${P}: naposledy použitý list zůstane v paměti i po otevření devátého`, async () => {
    const r = router();
    const path = await write('pult-lru.pdf', { layers: false });
    const ids: unknown[] = [];
    for (let k = 0; k < 8; k++)
      ids.push(json(await r.callTool('pdf_open', { path, clean: { tol: 0.01 + k / 100 } }))['sheet']);
    expect(json(await r.callTool('pdf_query', { sheet: ids[0], limit: 1 }))['ok']).toBe(true);
    await r.callTool('pdf_open', { path, clean: { tol: 0.2 } });
    expect(json(await r.callTool('pdf_query', { sheet: ids[0], limit: 1 }))['ok']).toBe(true);
    expect(json(await r.callTool('pdf_query', { sheet: ids[1], limit: 1 }))['error']).toMatchObject({
      code: 'no-sheet',
    });
  });
});
