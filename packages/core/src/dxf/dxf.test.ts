// Čtečka DXF (docs/navrh-editor-2d-1.md část 7, ED8; docs/navrh-znacky-2d.md 9.1): entity, bloky, kódování, chyby.
import { describe, expect, it } from 'vitest';
import {
  dxfBlock,
  dxfCircle,
  dxfEntity,
  dxfFile,
  dxfInsert,
  dxfLayer,
  dxfLine,
  dxfPoly,
  UKAZKA_DXF,
} from '../samples/dxf-ukazka.ts';
import { aciColor, lineTypeOf, penOfWeight } from './aci.ts';
import { decodeDxf } from './decode.ts';
import { readDxf, shapesBox } from './drawing.ts';
import { plainMtext } from './text.ts';
import { DXF_LIMITS, WHOLE_DRAWING, type DxfItem } from './types.ts';

const whole = (entities: string, o: { layers?: string; blocks?: string } = {}) => {
  const s = readDxf(dxfFile({ entities, ...o })).sources.find((x) => x.block === WHOLE_DRAWING);
  if (!s) throw new Error('výkres chybí');
  return s;
};
const items = (e: string, o = {}): readonly DxfItem[] => whole(e, o).items;
const shape = (e: string, o = {}) => items(e, o)[0]!.shape as never as Record<string, never>;
const bytes = (s: string) => Uint8Array.from([...s].map((c) => c.charCodeAt(0)));
const box = (e: string, o = {}) => {
  const b = shapesBox(items(e, o).map((i) => i.shape))!;
  return [b.min.x, b.min.y, b.max.x, b.max.y].map((v) => Math.round(v * 100) / 100 || 0);
};

describe('navrh-editor-2d / ED8 1: entity a souřadnice', () => {
  it('ED8 1: čára, křivka s vyboulením 1 : 1, oblouk, kružnice', () => {
    expect(shape(dxfLine('0', 1, 2, 3, 4))).toMatchObject({
      kind: 'line',
      a: { x: 1, y: 2 },
      b: { x: 3, y: 4 },
    });
    expect(shape(dxfPoly('0', true, [0, 0], [100, 0, 1], [100, 50], [0, 50]))).toMatchObject({
      kind: 'polyline',
      path: { bulges: [0, 1, 0, 0], closed: true },
    });
    expect(shape(dxfEntity('ARC', '0', [10, 0], [20, 0], [40, 5], [50, 0], [51, 90]))).toMatchObject({
      kind: 'arc',
      radius: 5,
      start: 0,
      end: Math.PI / 2,
    });
    expect(shape(dxfCircle('0', 3, 4, 5))).toMatchObject({ kind: 'circle', radius: 5 });
  });

  it('ED8 1: oblouk s výtažením −Z je zrcadlený (OCS)', () => {
    const flipped = dxfEntity(
      'ARC',
      '0',
      [10, 100],
      [20, 0],
      [40, 50],
      [50, 0],
      [51, 90],
      [210, 0],
      [220, 0],
      [230, -1],
    );
    // V OCS čtvrtoblouk 100–150 × 0–50; ve výkresu na záporném x.
    expect(box(flipped)).toEqual([-150, 0, -100, 50]);
  });

  it('ED8 1: elipsa a eliptický oblouk, i s normálou −Z', () => {
    const el = (...r: (readonly [number, number])[]) =>
      dxfEntity('ELLIPSE', '0', [10, 0], [20, 0], [11, 100], [21, 0], [40, 0.5], ...r);
    expect(box(el([41, 0], [42, 6.283185]))).toEqual([-100, -50, 100, 50]);
    expect(box(el([41, 0], [42, Math.PI / 2]))).toEqual([0, 0, 100, 50]);
    expect(box(el([41, 0], [42, Math.PI / 2], [230, -1]))).toEqual([0, -50, 100, 0]);
  });

  it('ED8 1: volná křivka prochází konci a drží tvar (Bézier)', () => {
    const s = dxfEntity(
      'SPLINE',
      '0',
      [71, 3],
      ...[0, 0, 0, 0, 1, 1, 1, 1].map((k) => [40, k] as const),
      ...[
        [0, 0],
        [0, 100],
        [100, 100],
        [100, 0],
      ].flatMap(([x, y]) => [[10, x!] as const, [20, y!] as const]),
    );
    box(s).forEach((v, i) => expect(Math.abs(v - [0, 0, 100, 75][i]!)).toBeLessThan(0.1));
  });

  it('ED8 1: stará křivka POLYLINE s vrcholy VERTEX; síť se přeskočí', () => {
    const v = (x: number, y: number, b = 0) => dxfEntity('VERTEX', '0', [10, x], [20, y], [42, b]);
    const end = '0\nSEQEND\n';
    const poly = dxfEntity('POLYLINE', '0', [66, 1], [70, 1]) + v(0, 0) + v(10, 0, 1) + v(10, 10) + end;
    expect(shape(poly + dxfLine('0', 0, 0, 1, 1))).toMatchObject({
      path: { bulges: [0, 1, 0], closed: true },
    });
    expect(whole(dxfEntity('POLYLINE', '0', [70, 64]) + v(0, 0) + end).skipped).toEqual({ POLYLINE: 1 });
  });

  it('ED8 1: text se značkami %%c %%d %%p a MTEXT bez formátu, řádky zvlášť', () => {
    const t = dxfEntity('TEXT', '0', [10, 0], [20, 0], [40, 10], [1, '%%c 25 %%p0,5 %%d']);
    expect(shape(t)).toMatchObject({ kind: 'text', text: 'Ø 25 ±0,5 °', at: { x: 0, y: 5 } });
    expect(plainMtext('{\\fArial|b0;Hrana} \\H2.5x;12\\S1/2;\\Pdruhý \\\\ \\{x\\}')).toBe(
      'Hrana 121/2\ndruhý \\ {x}',
    );
    const m = items(dxfEntity('MTEXT', '0', [10, 0], [20, 0], [40, 3], [71, 5], [1, 'a\\Pb']));
    expect(m.map((i) => (i.shape as { text?: string }).text)).toEqual(['a', 'b']);
  });

  it('ED8 1: čeština v kódování 1250, UTF-8 i \\U+XXXX', () => {
    const file = (v: string) =>
      dxfFile({ entities: dxfEntity('TEXT', '0', [10, 0], [20, 0], [40, 5], [1, v]) });
    const read = (b: Uint8Array) =>
      (readDxf(decodeDxf(b)).sources[0]!.items[0]!.shape as { text?: string }).text;
    // „Příčka Ø“: windows-1250 (ø tam není, proto jen česká písmena) a UTF-8 po bajtech.
    expect(read(bytes(file('P\xf8\xed\xe8ka \x8elut\xe1')))).toBe('Příčka Žlutá');
    expect(read(bytes(file('P\xc5\x99\xc3\xad\xc4\x8dka')))).toBe('Příčka');
    expect(read(bytes(file('P\\U+0159\\U+00ed\\U+010dka')))).toBe('Příčka');
  });
});

describe('navrh-editor-2d / ED8 3–4: hladiny, šrafy a bloky', () => {
  it('ED8 3: tloušťka hladiny 0,50 → pero 5, barva ACI, typ čáry; vypnutá hladina se nenačte', () => {
    const layers =
      dxfLayer('OBRYS', 1, 50, 'CENTER') + dxfLayer('POPIS', -7) + dxfLayer('LED', 3, 13, 'X', true);
    const s = whole(
      dxfLine('OBRYS', 0, 0, 1, 1) + dxfLine('POPIS', 0, 0, 1, 1) + dxfLine('LED', 0, 0, 1, 1),
      { layers },
    );
    expect(s.items).toHaveLength(1);
    expect(s.items[0]).toMatchObject({ pen: 5, color: '#ff0000', lineType: 'dash-dot' });
    expect(s.skipped).toEqual({ 'vypnutá hladina POPIS': 1, 'vypnutá hladina LED': 1 });
  });

  it('ED8 3: barvy ACI, tloušťky a typy čar', () => {
    expect([1, 5, 7, 10, 30, 90, 255].map(aciColor)).toEqual([
      '#ff0000',
      '#0000ff',
      '#000000',
      '#ff0000',
      '#ff8000',
      '#00ff00',
      '#ffffff',
    ]);
    expect([13, 25, 30, 100, 211, -1].map(penOfWeight)).toEqual([1, 3, 3, 7, 7, null]);
    expect(['HIDDEN2', 'DASHDOT', 'Čárkovaná', 'ByLayer'].map(lineTypeOf)).toEqual([
      'dashed-short',
      'dash-dot',
      'dashed',
      'solid',
    ]);
  });

  it('ED8 4: HATCH ANSI31 s ostrůvkem z hran i z křivky → šikmé čáry s otvorem', () => {
    const e = (a: number, b: number, c: number, d: number) =>
      [
        [72, 1],
        [10, a],
        [20, b],
        [11, c],
        [21, d],
      ] as const;
    const h = dxfEntity(
      'HATCH',
      '0',
      [10, 0],
      [20, 0],
      [2, 'ANSI31'],
      [70, 0],
      [71, 0],
      [91, 2],
      [92, 1],
      [93, 4],
      ...e(0, 0, 100, 0),
      ...e(100, 0, 100, 100),
      ...e(100, 100, 0, 100),
      ...e(0, 100, 0, 0),
      [97, 0],
      [92, 0],
      [93, 1],
      [72, 2],
      [10, 50],
      [20, 50],
      [40, 20],
      [50, 0],
      [51, 360],
      [73, 1],
      [97, 0],
      [75, 0],
      [76, 1],
      [78, 1],
      [53, 45],
      [98, 1],
      [10, 5],
      [20, 5],
    );
    const s = shape(h) as never as {
      hatchId: string;
      holes: unknown[];
      fillColor: null;
      boundary: { points: unknown[] };
    };
    expect(s.hatchId).toBe('hatch.teren');
    expect(s.boundary.points).toHaveLength(4);
    expect(s.holes).toHaveLength(1);
    expect(s.fillColor).toBeNull();
  });

  it('ED8 4: vnořený blok s měřítkem, zrcadlením a natočením; dle bloku a hladina 0 dědí', () => {
    const blocks =
      dxfBlock('vnitrni', dxfEntity('LINE', '0', [62, 0], [10, 10], [20, 0], [11, 20], [21, 5]), 10, 0) +
      dxfBlock('vnejsi', dxfInsert('vnitrni', 100, 0, [41, -2], [42, 2], [50, 90], [62, 0]));
    const layers = dxfLayer('B', 5);
    const e = dxfEntity('INSERT', 'B', [2, 'VNEJSI'], [10, 1000], [20, 0], [62, 1]);
    const [i] = items(e, { blocks, layers });
    // Vnitřní čára (0,0)–(10,5) → měřítko (−20,10) → natočení o 90° (−10,−20) → posun 100 a 1000.
    const s = i!.shape as { a: { x: number; y: number }; b: { x: number; y: number } };
    expect([s.a.x, s.a.y, s.b.x, s.b.y].map(Math.round)).toEqual([1100, 0, 1090, -20]);
    expect(i).toMatchObject({ layer: 'B', color: '#ff0000' });
  });

  it('ED8 4: nestejné měřítko udělá z kružnice elipsu; pole MINSERT; zrcadlený oblouk se neobrátí', () => {
    const blocks =
      dxfBlock('k', dxfCircle('0', 0, 0, 10)) + dxfBlock('o', dxfPoly('0', false, [0, 0, 1], [10, 0]));
    expect(box(dxfInsert('k', 0, 0, [41, 3]), { blocks })).toEqual([-30, -10, 30, 10]);
    expect(box(dxfInsert('k', 0, 0, [70, 3], [71, 2], [44, 100], [45, 50]), { blocks })).toEqual([
      -10, -10, 210, 60,
    ]);
    // Vyboulení 1 zleva doprava = oblouk dolů; po zrcadlení podle svislé osy pořád dolů.
    expect(box(dxfInsert('o', 0, 0, [41, -1]), { blocks })).toEqual([-10, -5, 0, 0]);
  });

  it('ED8: kóta se rozloží ze svého bloku, hodnota atributu je text, těleso se ohlásí', () => {
    const blocks =
      dxfBlock('*D1', dxfLine('0', 0, 0, 50, 0)) +
      dxfBlock('a', dxfEntity('ATTDEF', '0', [10, 0], [20, 0], [40, 5], [1, 'x']));
    const s = whole(
      dxfEntity('DIMENSION', '0', [2, '*D1']) +
        dxfInsert('a', 0, 0, [66, 1]) +
        dxfEntity('ATTRIB', '0', [10, 0], [20, 0], [40, 5], [1, 'WC 01']) +
        '0\nSEQEND\n' +
        dxfEntity('3DSOLID', '0') +
        dxfEntity('IMAGE', '0'),
      { blocks },
    );
    expect(s.items.map((i) => i.shape.kind)).toEqual(['line', 'text']);
    expect(s.skipped).toEqual({ '3DSOLID': 1, IMAGE: 1 });
  });
});

describe('navrh-znacky-2d 9.1: poškozený, cizí nebo obří soubor nespadne, řekne proč', () => {
  it('9.1: DWG a binární DXF poradí převod', () => {
    expect(() => decodeDxf(bytes('AC1032\0\0\0\0'))).toThrow(/DWG.*Převeď/);
    expect(() => decodeDxf(bytes('AutoCAD Binary DXF\r\n\x1a\0'))).toThrow(/binární/);
  });

  it('9.1: cizí text, poškozený řádek a prázdný soubor', () => {
    expect(() => readDxf('{"a":1}')).toThrow(/není textový výkres DXF/);
    expect(() => readDxf('')).toThrow(/není textový výkres DXF/);
    expect(() => readDxf('0\nSECTION\n2\nENTITIES\n0\nLINE\nnesmysl\n5\n')).toThrow(/řádek 7/);
  });

  it('9.1: entita s nečitelným číslem se přeskočí, ostatní zůstanou; neúplný soubor se ohlásí', () => {
    const bad =
      dxfEntity('LINE', '0', [10, 'abc'], [20, 0], [11, 1], [21, 1]) + dxfEntity('CIRCLE', '0', [10, 0]);
    const s = whole(bad + dxfLine('0', 0, 0, 5, 5));
    expect(s.items).toHaveLength(1);
    expect(s.skipped).toEqual({ 'LINE – poškozené': 1, 'CIRCLE – poškozené': 1 });
    const cut = dxfFile({ entities: dxfLine('0', 0, 0, 5, 5) + dxfLine('0', 0, 0, 5, 9) });
    expect(readDxf(cut.slice(0, cut.lastIndexOf('LINE'))).truncated).toBe(true);
    expect(readDxf(cut).truncated).toBe(false);
  });

  it('9.1: zacyklený blok a lavina vnořených bloků skončí hláškou, ne zamrznutím', () => {
    const loop =
      dxfBlock('a', dxfInsert('b', 0, 0) + dxfLine('0', 0, 0, 1, 1)) + dxfBlock('b', dxfInsert('a', 0, 0));
    expect(whole(dxfInsert('a', 0, 0), { blocks: loop }).skipped).toEqual({ 'zacyklený blok': 1 });
    const ten = (n: string) => Array.from({ length: 10 }, () => dxfInsert(n, 0, 0)).join('');
    let blocks = dxfBlock('b0', dxfLine('0', 0, 0, 1, 1));
    for (let i = 1; i < 10; i++) blocks += dxfBlock(`b${i}`, ten(`b${i - 1}`));
    const s = whole(ten('b9'), { blocks });
    expect(s.error).toMatch(/čar/);
    expect(s.items).toEqual([]);
  });

  it('9.1: soubor nad mez velikosti se odmítne hned', () => {
    expect(() => decodeDxf(new Uint8Array(DXF_LIMITS.size + 1))).toThrow(/moc velký/);
  });

  it('9.1: ukázkový soubor – nabídne vložené bloky, vnořený háček ne', () => {
    const d = readDxf(decodeDxf(bytes(UKAZKA_DXF)));
    expect(d.suggested).toEqual(['WC_pudorys', 'WC_pohled', 'WC_bok', 'Ramínko – pohled', 'Muž – zepředu']);
  });
});
