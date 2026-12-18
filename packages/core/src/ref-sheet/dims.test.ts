import { describe, expect, it } from 'vitest';
import { cleanSheet } from './clean.ts';
import { parseDimNumber } from './dim-number.ts';
import { mm, sheetDims } from './dim-report.ts';
import { queryItems } from './query.ts';
import { sheetLayout } from './regions.ts';
import { scaleTexts, snapScale } from './scale.ts';
import { dimCol, dimRow, merge, outline, rect } from './test-dims.ts';
import { path, seg, sheet, text, v } from './test-sheet.ts';

/**
 * Vymyšlený list: půdorys pultu 3000 × 600 v 1:25 (13 správných kót, jedna přepsaná 1350 místo 1300, police
 * 2050 s kótou) a pohled 1:20 vedle.
 */
function deskSheet() {
  const plan = merge(
    {
      paths: [outline(rect(30, 180, 120, 24)), path([[seg(v(40, 195), v(122, 195))]], { layer: 'NABYTEK' })],
      texts: [],
    },
    dimRow([30, 54, 102, 150], 172, 1, 25),
    dimRow([30, 150], 164, 1, 25),
    dimRow([30, 82], 156, 1, 25, [1350]),
    dimRow([30, 50, 70, 90, 110, 130, 150], 220, -1, 25),
    dimRow([40, 122], 212, -1, 25),
    dimCol([180, 204], 160, -1, 25),
    dimCol([180, 204], 20, 1, 25),
    { paths: [], texts: [text('PŮDORYS M 1:25', v(30, 146), 4, { layer: 'POPIS' })] },
  );
  const elev = merge(
    { paths: [outline(rect(220, 180, 150, 55))], texts: [] },
    dimRow([220, 250, 370], 172, 1, 20),
    dimCol([180, 235], 380, -1, 20),
    { paths: [], texts: [text('POHLED A 1:20', v(220, 240), 4, { layer: 'POPIS' })] },
  );
  const all = merge(plan, elev);
  return cleanSheet(sheet(all.paths, all.texts, ['NABYTEK', 'KOTY', '0', 'POPIS']));
}

/** Rušivé čáry u kót: posunutý text malé kóty, trojúhelník výškové kóty, obrys židle, dvě čáry nad sebou. */
function noisySheet() {
  const small = dimRow([30, 32, 82], 172, 1, 25);
  const t50 = small.texts[0] as (typeof small.texts)[number];
  small.texts[0] = { ...t50, at: v(t50.at.x + 3, t50.at.y) };
  const parts = merge(small, dimRow([30, 70], 200, 1, 25), dimRow([30, 50], 203.5, 1, 25), {
    paths: [
      path([[seg(v(61, 171), v(63, 173))]], { layer: 'KOTY_POM' }),
      path([[seg(v(63, 173), v(65, 171)), seg(v(65, 171), v(61, 171))]], { layer: 'X' }),
      path([[seg(v(40, 171), v(42, 173)), seg(v(42, 173), v(46, 173))]], { layer: 'NABYTEK' }),
    ],
    texts: [],
  });
  return cleanSheet(sheet(parts.paths, parts.texts, ['KOTY', '0', 'KOTY_POM', 'X', 'NABYTEK']));
}

describe('podkladový list – kóty a měřítko (PM2)', () => {
  it('navrh-pdf-podklad 4.4 / PM2: čárka je samostatná šikmá nebo kolmá úsečka; posunutý text malé kóty; text nad čarou', () => {
    const s = noisySheet();
    const rep = sheetDims(s, { regions: [], sheetTexts: [] }, undefined, {
      id: 'R1',
      rect: { x0: 0, y0: 0, x1: 420, y1: 297 },
      kind: 'plan',
      title: null,
      items: 0,
      texts: 0,
      marks: [],
      members: s.items.map((i) => i.id),
    });
    const byValue = (x: number) => rep[0]?.dims.find((d) => d.value === x);
    expect(byValue(1250)).toMatchObject({ measured: 50, ok: true });
    expect(byValue(50)).toMatchObject({ measured: 2, ok: true, flags: ['shifted'] });
    expect(byValue(1000)).toMatchObject({ measured: 40, ok: true });
    expect(rep[0]?.summary).toBe('1:25 z kót · 4 souhlasí');
  });

  it('navrh-pdf-podklad PM2 1: půdorys → „1:25 z kót“ se souhlasícími kótami, text „M 1:25“ jako druhý důkaz', () => {
    const s = deskSheet();
    const layout = sheetLayout(s);
    const plan = sheetDims(s, layout).find((r) => r.scale === 25);
    expect(plan?.summary).toMatch(/^1:25 z kót · 13 souhlasí, 1 nesouhlasí \(D\d+ o 50 mm\)$/);
    expect(plan?.candidates[0]?.evidence).toEqual(['kóty 13/14 souhlasí', 'text „PŮDORYS M 1:25“ v oblasti']);
  });

  it('navrh-pdf-podklad PM2 2: přepsaná kóta je otázka s id a polohou', () => {
    const s = deskSheet();
    const plan = sheetDims(s, sheetLayout(s)).find((r) => r.scale === 25);
    expect(plan?.questions).toHaveLength(1);
    const q = plan?.questions[0];
    const d = plan?.dims.find((x) => x.id === q?.id);
    expect(d).toMatchObject({ value: 1350, real: 1300, diff: 50, ok: false });
    expect(q?.text).toBe('kóta 1 350 měří 1 300 při 1:25 (rozdíl 50 mm)');
    expect(q?.at[0]).toBeCloseTo(56, 0);
    expect(q?.at[1]).toBeCloseTo(158.2, 0);
  });

  it('navrh-pdf-podklad PM2 3: pohled 1:20 na stejném listu má své měřítko', () => {
    const s = deskSheet();
    const layout = sheetLayout(s);
    const reports = sheetDims(s, layout);
    expect(reports.map((r) => r.scale).sort()).toEqual([20, 25]);
    const elev = reports.find((r) => r.scale === 20);
    expect(layout.regions.find((r) => r.id === elev?.region)?.kind).toBe('elevation');
    expect(elev?.summary).toBe('1:20 z kót · 3 souhlasí');
  });

  it('navrh-pdf-podklad PM2 4: pdf_query s rámcem → hrana desky 3000 a souřadnice podlaží po natočení 90°', () => {
    const s = deskSheet();
    const layout = sheetLayout(s);
    const frame = { scale: 25, origin: v(30, 180), rotation: 90, at: v(1000, 2000) };
    const desk = queryItems(s, layout.regions, { kinds: ['polyline'], layers: ['NABYTEK'], frame }).items[0];
    const pts = desk?.['points'] as [number, number][];
    expect(pts).toContainEqual([1000, 2000]);
    expect(pts).toContainEqual([1000, 5000]);
    expect(pts).toContainEqual([400, 5000]);
  });

  it('navrh-pdf-podklad PM2 5: kóta s přilehlou hranou „hrana N = 2 050“', () => {
    const s = deskSheet();
    const plan = sheetDims(s, sheetLayout(s)).find((r) => r.scale === 25);
    const shelf = s.items.find((i) => i.kind === 'line' && i.layer === 'NABYTEK');
    const d = plan?.dims.find((x) => x.value === 2050);
    expect(d?.edge).toEqual({ id: shelf?.id, length: 2050 });
    expect(`hrana ${d?.edge?.id} = ${mm(d?.edge?.length ?? 0)}`).toBe(`hrana ${shelf?.id} = 2 050`);
  });

  it('navrh-pdf-podklad 4.4 / PM2: číslo kóty – tisíce, desetinná čárka, poloměr; značky a výšky nejsou kóty', () => {
    expect(parseDimNumber('1 220')).toEqual({ value: 1220, kind: 'linear' });
    expect(parseDimNumber('1.220')).toEqual({ value: 1220, kind: 'linear' });
    expect(parseDimNumber('12,5')).toEqual({ value: 12.5, kind: 'linear' });
    expect(parseDimNumber('R60')).toEqual({ value: 60, kind: 'radius' });
    expect(parseDimNumber('Ø 32')).toEqual({ value: 32, kind: 'diameter' });
    for (const s of ['01', '+0,450', '1:25', 'výška 750 mm', 'A']) expect(parseDimNumber(s)).toBeNull();
  });

  it('navrh-pdf-podklad Rozhodl Code 4: řada měřítek (do 2 %) a měřítko z textu', () => {
    expect(snapScale(24.6)).toBe(25);
    expect(snapScale(19.8)).toBe(20);
    expect(snapScale(33.2)).toBe(33);
    expect(scaleTexts(['M 1:0', 'měřítko 1:0,0'])).toEqual([]);
    expect(scaleTexts(['PŮDORYS M 1:25', 'měřítko 1 : 20', 'kóta 11:25'])).toEqual([
      { scale: 25, str: 'PŮDORYS M 1:25' },
      { scale: 20, str: 'měřítko 1 : 20' },
    ]);
  });
});
