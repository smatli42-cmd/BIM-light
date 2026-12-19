// List bez hladin (fronta-nalezu-2 PK-4): jedna oblast obsáhla všechny pohledy – pohledy blíž než mezera oblastí
// nebo spojené společnou čarou (podlaha pod pohledem i řezem). Oblast s víc nadpisy pohledů se rozdělí.
// Vymyšlený list A3, žádná reálná data.
import { describe, expect, it } from 'vitest';
import { cleanSheet } from './clean.ts';
import { sheetLayout } from './regions.ts';
import { path, polySegs, sheet, text, v } from './test-sheet.ts';

const box = (x: number, y: number, w: number, h: number) =>
  polySegs(v(x, y), v(x + w, y), v(x + w, y + h), v(x, y + h), v(x, y));
const ln = (x0: number, y0: number, x1: number, y1: number) => path([polySegs(v(x0, y0), v(x1, y1))]);

/** Vnitřní rámeček 20/10 mm po kusech: přerušený v rozích razítka (x 230, y 60) a uprostřed levé strany. */
const framePieces = () => [
  ln(20, 10, 230, 10),
  ln(230, 10, 410, 10),
  ln(410, 10, 410, 60),
  ln(410, 60, 410, 287),
  ln(410, 287, 20, 287),
  ln(20, 287, 20, 150),
  ln(20, 150, 20, 10),
  ln(230, 10, 230, 60),
  ln(230, 60, 410, 60),
];

describe('fronta-nalezu-2 PK-4: list bez hladin s rámečkem po kusech', () => {
  it('PK-4: pohledy u rámečku zůstanou samostatnými oblastmi (rámeček je spojit nesmí)', () => {
    const raw = sheet(
      [
        ...framePieces(),
        path([box(24, 150, 150, 100)]),
        path([box(250, 150, 156, 80)]),
        path([box(24, 70, 120, 60)]),
      ],
      [
        text('PŮDORYS 1:20', v(24, 254), 4),
        text('POHLED ZEPŘEDU 1:20', v(250, 234), 4),
        text('ŘEZ A-A 1:20', v(24, 134), 4),
        ...['Investor: Ukázka s.r.o.', 'Akce: Pult', 'Výkres: Sestava', 'Měřítko 1:20', 'Datum 12/2026'].map(
          (s, i) => text(s, v(240, 50 - i * 8), 3),
        ),
      ],
      [],
    );
    const regions = sheetLayout(cleanSheet(raw)).regions;
    const kinds = regions.map((r) => r.kind).sort();
    expect(kinds).toEqual(['elevation', 'plan', 'section', 'title']);
  });

  const TITLE = ['Investor: Ukázka s.r.o.', 'Akce: Pult', 'Výkres: Sestava', 'Měřítko 1:20', 'Datum 12/2026'];
  const titleBlock = () => TITLE.map((s, i) => text(s, v(300, 50 - i * 8), 3));
  const kindsOf = (paths: ReturnType<typeof path>[], titles: ReturnType<typeof text>[]) =>
    sheetLayout(cleanSheet(sheet(paths, [...titles, ...titleBlock()], [])))
      .regions.filter((r) => r.kind !== 'title')
      .map((r) => `${r.kind} ${r.title}`)
      .sort();

  it('PK-4: pohledy 3 mm od sebe (blíž než mezera oblastí) s vlastními nadpisy jsou dvě oblasti', () => {
    const kinds = kindsOf(
      [path([box(30, 150, 150, 100), box(40, 160, 30, 30)]), path([box(183, 150, 150, 80)])],
      [text('PŮDORYS 1:20', v(30, 253), 4), text('POHLED ZEPŘEDU 1:20', v(183, 233), 4)],
    );
    expect(kinds).toEqual(['elevation POHLED ZEPŘEDU 1:20', 'plan PŮDORYS 1:20']);
  });

  it('PK-4: pohled a řez na společné čáře podlahy jsou dvě oblasti', () => {
    const kinds = kindsOf(
      [
        path([box(30, 80, 100, 80)]),
        path([box(150, 80, 100, 80), box(170, 100, 20, 40)]),
        ln(25, 80, 255, 80),
      ],
      [text('POHLED ZEPŘEDU 1:20', v(30, 163), 4), text('ŘEZ A-A 1:20', v(150, 163), 4)],
    );
    expect(kinds).toEqual(['elevation POHLED ZEPŘEDU 1:20', 'section ŘEZ A-A 1:20']);
  });
});
