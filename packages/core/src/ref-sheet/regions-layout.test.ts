import { describe, expect, it } from 'vitest';
import { cleanSheet } from './clean.ts';
import { queryItems } from './query.ts';
import { kindOfText, markCode, REF_REGION_WORDS } from './region-words.ts';
import { sheetLayout } from './regions.ts';
import { sheetSummary } from './summary.ts';
import { path, polySegs, sheet, text, v } from './test-sheet.ts';

const box = (x: number, y: number, w: number, h: number) =>
  polySegs(v(x, y), v(x + w, y), v(x + w, y + h), v(x, y + h), v(x, y));

const POPIS = { layer: 'POPIS' };

/**
 * Vymyšlený list jako u výkresu nábytku: půdorys bez titulku jen se značkou pohledu „01“, nad ním pohled,
 * mezi nimi popisek s odkazovou čarou do pohledu, titul listu velkým písmem a blok specifikace bez kresby.
 */
function furnitureSheet() {
  return cleanSheet(
    sheet(
      [
        path([box(10, 10, 400, 277)], { layer: 'RAMEC' }),
        path([box(40, 40, 120, 80), box(50, 50, 30, 30)], { layer: 'NABYTEK' }),
        path([box(40, 135, 120, 60)], { layer: 'NABYTEK' }),
        path([polySegs(v(99, 131), v(95, 138))], POPIS),
        path([polySegs(v(170, 80), v(176, 77), v(176, 83), v(170, 80))], { layer: 'ZNACKY', paint: 'fill' }),
      ],
      [
        ...['Deska dub 25 mm', 'hrana ABS 2 mm', 'viz detail'].map((s, i) =>
          text(s, v(100, 130 - i * 3), 2, POPIS),
        ),
        text('01', v(178, 78), 3, { layer: 'ZNACKY' }),
        text('POHLED 01', v(40, 200), 4, POPIS),
        text('PULT VYMYŠLENÝ', v(250, 265), 7, POPIS),
        text('SPECIFIKACE', v(250, 135), 3.5, POPIS),
        ...['1 deska', '2 bok', '3 dvířka', '4 sokl', '5 police'].map((s, i) =>
          text(s, v(250, 130 - i * 4), 2.5, POPIS),
        ),
      ],
      ['RAMEC', 'NABYTEK', 'POPIS', 'ZNACKY'],
    ),
  );
}

describe('podkladový list – oblasti listu (PM2)', () => {
  it('navrh-pdf-podklad 4.4 / PM2: popisek s odkazovou čarou mezi pohledy je nespojí a patří pohledu, kam ukazuje', () => {
    const s = furnitureSheet();
    const { regions } = sheetLayout(s);
    const views = regions.filter((r) => r.kind === 'plan' || r.kind === 'elevation');
    expect(views.map((r) => r.kind).sort()).toEqual(['elevation', 'plan']);
    const elev = views.find((r) => r.kind === 'elevation');
    const texts = queryItems(s, regions, { region: elev?.id ?? '', kinds: ['text'] }).items.map(
      (t) => t['str'],
    );
    expect(texts).toContain('Deska dub 25 mm');
    expect(texts).toContain('POHLED 01');
  });

  it('navrh-pdf-podklad 4.4 / PM2: značka pohledu patří k oblasti; oblast se značkou cizího pohledu je půdorys', () => {
    const { regions } = sheetLayout(furnitureSheet());
    const plan = regions.find((r) => r.kind === 'plan');
    expect(plan).toMatchObject({ title: null, marks: ['01'] });
    expect(regions.every((r) => r.kind !== 'unknown')).toBe(true);
  });

  it('navrh-pdf-podklad 4.4 / PM2: titul listu není oblast, ale text listu; specifikace bez kresby je legenda', () => {
    const s = furnitureSheet();
    const layout = sheetLayout(s);
    expect(layout.sheetTexts).toEqual(['PULT VYMYŠLENÝ']);
    expect(layout.regions.find((r) => r.kind === 'legend')).toMatchObject({ title: 'SPECIFIKACE', texts: 6 });
    expect(layout.regions).toHaveLength(3);
    const sum = sheetSummary(s, layout);
    expect(sum.sheetTexts).toEqual(['PULT VYMYŠLENÝ']);
    expect(sum.titleTexts).toContain('3 dvířka');
    expect(sum.regions.every((r) => !('members' in r))).toBe(true);
  });

  it('navrh-pdf-podklad 4.4 / PM2: druh oblasti ze slovníku dat; kód titulku pro značky', () => {
    expect(REF_REGION_WORDS.find((w) => w.kind === 'legend')?.roots).toContain('specifik');
    expect(kindOfText('Specifikace prvků')).toBe('legend');
    expect(kindOfText('ŘEZ A-A')).toBe('section');
    expect(kindOfText('Deska dub')).toBeNull();
    expect(markCode('POHLED 01')).toBe('01');
    expect(markCode('ŘEZ A-A')).toBe('A');
    expect(markCode('PŮDORYS 1:25')).toBeNull();
  });

  it('navrh-pdf-podklad 4.4 / PM2: nadpis pohledu dál než mezera oblastí patří nejbližšímu pohledu bez nadpisu', () => {
    const s = cleanSheet(
      sheet(
        [
          path([box(40, 40, 80, 40)], { layer: 'NABYTEK' }),
          path([box(200, 40, 80, 40)], { layer: 'NABYTEK' }),
        ],
        [
          text('PŮDORYS', v(40, 88), 4, POPIS),
          text('POHLED A', v(200, 30), 4, POPIS),
          text('SPECIFIKACE', v(300, 70), 3.5, POPIS),
          text('1 deska', v(300, 66), 2.5, POPIS),
        ],
        ['NABYTEK', 'POPIS'],
      ),
    );
    const { regions } = sheetLayout(s);
    expect(regions.map((r) => [r.kind, r.title, r.items])).toEqual([
      ['plan', 'PŮDORYS', 2],
      ['elevation', 'POHLED A', 2],
      ['legend', 'SPECIFIKACE', 2],
    ]);
  });

  it('navrh-pdf-podklad 4.4 / PM2 (kontrola rozdílu): poznámka se slovem „řez“ uprostřed věty není nadpis pohledu', () => {
    const s = cleanSheet(
      sheet(
        [path([box(40, 40, 80, 40)], { layer: 'NABYTEK' })],
        [text('provedení viz řez A-A', v(40, 20), 2.5, POPIS)],
        ['NABYTEK', 'POPIS'],
      ),
    );
    const { regions } = sheetLayout(s);
    expect(regions.map((r) => [r.title, r.texts])).toEqual([
      [null, 0],
      ['provedení viz řez A-A', 1],
    ]);
  });
});
