// Export do PDF čtený zpět (akceptační list export PDF 2–3, 6–8; docs/STAV-vykresy.md): velikost stránky, měřítko,
// tloušťky čar, barvy, záložky a údaje o souboru, chyba jedné kresby.
import {
  composeSheet,
  orderedSheets,
  penWidthMm,
  sheetLabel,
  type Model,
  type RawPath,
  type Vec2,
} from '@bim-light/core';
import { beforeAll, describe, expect, it } from 'vitest';
import { readLayers, readPage, type PdfDoc } from '../pdf/read.ts';
import { exported, sampleModel } from './read-back.ts';

const T = 'export PDF';
const PLAN = 'Půdorys 1.NP';
let m: Model;
let doc: PdfDoc;

const page = async (d: PdfDoc, n: number) => readPage(d, n, await readLayers(d));
const pageOf = (name: string) => orderedSheets(m).findIndex((s) => sheetLabel(m, s).includes(name)) + 1;
const ends = (paths: readonly RawPath[]) =>
  paths.flatMap((p) => p.subpaths.flat().flatMap((s) => [s.a, s.b]));
const nearest = (pts: readonly Vec2[], q: Vec2) =>
  Math.min(...pts.map((p) => Math.hypot(p.x - q.x, p.y - q.y)));

beforeAll(async () => {
  m = sampleModel('vykresy');
  ({ doc } = await exported(m));
});

describe(`${T} 2: přesnost`, () => {
  it('každá stránka má skutečnou velikost listu v pořadí Organizátoru', async () => {
    const sizes = [];
    for (let i = 1; i <= doc.numPages; i++) {
      const { size } = await page(doc, i);
      sizes.push([Math.round(size.w * 100) / 100, Math.round(size.h * 100) / 100]);
    }
    expect(sizes).toEqual(
      orderedSheets(m).map((s) => {
        const c = composeSheet(m, s.id)!.size;
        return [c.width, c.height];
      }),
    );
  });

  it('formát na výšku, vlastní rozměr i list delší než 5 m mají správnou velikost', async () => {
    const [first] = orderedSheets(m);
    const size = async (format: object) => {
      const own = { ...m, sheets: { ...m.sheets, [first!.id]: { ...first!, format } } } as Model;
      const d = await exported(own, { sheetIds: [first!.id] });
      const p = await d.doc.getPage(1);
      const [, , w, h] = p.view as [number, number, number, number];
      return [w, h].map((v) => Math.round((v * p.userUnit * 254) / 72) / 10);
    };
    expect(await size({ key: 'A4', landscape: false })).toEqual([210, 297]);
    expect(await size({ key: 'A0', landscape: true })).toEqual([1189, 841]);
    expect(await size({ key: 'custom', landscape: false, width: 700, height: 500 })).toEqual([700, 500]);
    expect(await size({ key: 'custom', landscape: false, width: 6000, height: 500 })).toEqual([6000, 500]);
  });

  it('obrys stěny leží v měřítku a jeho čára má tloušťku pera v mm', async () => {
    const n = pageOf(PLAN);
    const composed = composeSheet(m, orderedSheets(m)[n - 1]!.id)!;
    const d = composed.drawings.find((x) => x.drawing.source.kind === 'view')!;
    const outline = d.content!.primitives.find((p) => p.kind === 'line' && p.source.role === 'obrys');
    if (outline?.kind !== 'line') throw new Error('půdorys nemá obrys stěny');
    const [{ at, anchor }, corner] = [d.drawing, outline.points[0]!];
    const paper = {
      x: at.x + (corner.x - anchor.x) / d.scale,
      y: at.y + (corner.y - anchor.y) / d.scale,
    };
    const width = penWidthMm(m.display.penTable, outline.stroke.pen, d.scale);
    const lines = (await page(doc, n)).paths.filter(
      (p) => p.paint === 'stroke' && p.layer === 'Stěny a sloupy',
    );
    const thick = lines.filter((p) => Math.abs(p.width - width) < 0.002);
    expect(thick.length).toBeGreaterThan(0);
    expect(nearest(ends(thick), paper)).toBeLessThan(0.005);
  });

  it('čárkovaná čára má vzor v mm papíru', async () => {
    const dashes = (await page(doc, pageOf(PLAN))).paths.flatMap((p) => (p.dash ? [p.dash] : []));
    expect(dashes.length).toBeGreaterThan(0);
    for (const d of dashes) expect(Math.max(...d)).toBeLessThan(40);
  });
});

describe(`${T} 3: všechno vektorově`, () => {
  it('na výkrese bez bitmapového loga není žádný obrázek', async () => {
    for (let i = 1; i <= doc.numPages; i++) expect((await page(doc, i)).images).toBe(0);
  });
});

describe(`${T} 6: barvy`, () => {
  const isGray = (c: string) => c.slice(1, 3) === c.slice(3, 5) && c.slice(3, 5) === c.slice(5, 7);
  it('černobíle jsou čáry a texty černé a výplně šedé', async () => {
    const dum = sampleModel('ed1');
    const { doc: mono } = await exported(dum, { colors: 'mono' });
    const { paths, texts } = await page(mono, 1);
    expect(texts.length).toBeGreaterThan(0);
    expect(new Set(texts.map((t) => t.color))).toEqual(new Set(['#000000']));
    const lines = new Set(paths.filter((p) => p.paint === 'stroke').map((p) => p.color));
    expect([...lines].filter((c) => c !== '#ffffff')).toEqual(['#000000']);
    expect(paths.filter((p) => p.paint !== 'stroke').every((p) => isGray(p.color))).toBe(true);
  });
});

describe(`${T} 7: záložky a údaje o souboru`, () => {
  it('záložky jsou složky a v nich výkresy, výkres bez složky je nahoře', async () => {
    const outline = await doc.getOutline();
    const titles = outline.map((o) => [o.title, o.items.map((i: { title: string }) => i.title)]);
    expect(titles).toContainEqual([
      'D.1.1 Architektonicko-stavební řešení',
      expect.arrayContaining(['D.1.1.01 Půdorys 1.NP']),
    ]);
    const all = outline.flatMap((o) => (o.items.length ? o.items : [o]));
    expect(all).toHaveLength(doc.numPages);
  });

  it('v údajích je název projektu a program, žádný autor', async () => {
    const { info } = (await doc.getMetadata()) as { info: Record<string, unknown> };
    expect(info).toMatchObject({ Title: m.project.name, Creator: 'BIM-light', Producer: 'BIM-light' });
    expect(info.Author).toBeUndefined();
    expect(info.Subject).toBeUndefined();
  });
});

describe(`${T} 8: chyba jedné kresby`, () => {
  it('kresba, která spadne, se nahlásí jménem a zbytek výkresu se exportuje', async () => {
    const s = orderedSheets(m)[pageOf(PLAN) - 1]!;
    const bad = s.drawings.find((d) => d.source.kind === 'section')!;
    const section = m.sections[bad.source.id]!;
    const broken = {
      ...m,
      sections: { ...m.sections, [section.id]: { ...section, points: null } },
    } as unknown as Model;
    const { doc: d, result } = await exported(broken, { sheetIds: [s.id] });
    expect(result.notes.some((n) => n.includes(sheetLabel(m, s)) && n.includes(section.name))).toBe(true);
    expect((await page(d, 1)).texts.map((t) => t.str)).toContain('kresbu se nepodařilo spočítat');
    expect((await page(d, 1)).paths.some((p) => p.layer === 'Stěny a sloupy')).toBe(true);
  });
});
