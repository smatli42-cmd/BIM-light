import { describe, expect, it } from 'vitest';
import { cleanSheet } from './clean.ts';
import { layerRole } from './layers.ts';
import { queryItems, QUERY_BUDGET, RefQueryError } from './query.ts';
import { findRegions } from './regions.ts';
import { sheetSummary, WARN_NO_VECTORS } from './summary.ts';
import { path, polySegs, seg, sheet, text, v } from './test-sheet.ts';

const box = (x: number, y: number, w: number, h: number) =>
  polySegs(v(x, y), v(x + w, y), v(x + w, y + h), v(x, y + h), v(x, y));

/** Vymyšlený list: rámeček, dva pohledy s titulky, razítko vpravo dole. */
function twoViews() {
  return cleanSheet(
    sheet(
      [
        path([box(10, 10, 400, 277)], { layer: 'RAMEC' }),
        path([box(40, 150, 120, 60), [seg(v(40, 180), v(160, 180))]], { layer: 'NABYTEK', color: '#0000ff' }),
        path([box(220, 150, 120, 60), [seg(v(220, 160), v(340, 160))]], {
          layer: 'NABYTEK',
          color: '#0000ff',
        }),
        path([box(320, 15, 85, 40), [seg(v(320, 30), v(405, 30))]], { layer: 'RAZITKO' }),
      ],
      [
        text('PŮDORYS 1:25', v(40, 140), 5, { layer: 'TEXT' }),
        text('POHLED A', v(220, 140), 5, { layer: 'TEXT' }),
        ...['Investor: Vymyšlený', 'Zakázka: pult', 'Měřítko 1:25'].map((s, i) =>
          text(s, v(325, 45 - i * 6), 2.5, { layer: 'RAZITKO' }),
        ),
      ],
      ['RAMEC', 'NABYTEK', 'RAZITKO', 'TEXT'],
    ),
  );
}

describe('podkladový list – hladiny, oblasti, dotaz', () => {
  it('navrh-pdf-podklad Rozhodl Code 7: role hladiny ze slovníku kořenů, bez ohledu na diakritiku', () => {
    expect(layerRole('NÁBYTEK')).toBe('furniture');
    expect(layerRole('A-KÓTY')).toBe('dimension');
    expect(layerRole('Razítko')).toBe('title');
    expect(layerRole('stěny')).toBe('construction');
    expect(layerRole('0')).toBe('other');
  });

  it('navrh-pdf-podklad 4.4: oblasti bez rámečku, s titulkem a odhadem druhu; razítko podle hladiny', () => {
    const s = twoViews();
    const regions = findRegions(s);
    expect(regions.map((r) => [r.id, r.kind, r.title])).toEqual([
      ['R1', 'plan', 'PŮDORYS 1:25'],
      ['R2', 'elevation', 'POHLED A'],
      ['R3', 'title', 'Investor: Vymyšlený'],
    ]);
    const sum = sheetSummary(s, regions);
    expect(sum.titleTexts).toContain('Zakázka: pult');
    expect(sum.layers.find((l) => l.name === 'NABYTEK')).toMatchObject({
      role: 'furniture',
      colors: ['#0000ff'],
    });
  });

  it('navrh-pdf-podklad 5: pdf_query filtruje oblastí a barvou; neznámá oblast je chyba s nápovědou', () => {
    const s = twoViews();
    const regions = findRegions(s);
    const r = queryItems(s, regions, { region: 'R1', colors: ['#0000FF'] });
    expect(r.items.length).toBeGreaterThan(0);
    expect(r.items.every((i) => i['color'] === '#0000ff')).toBe(true);
    expect(() => queryItems(s, regions, { region: 'R9' })).toThrow(RefQueryError);
    expect(() => queryItems(s, regions, { layers: ['X'] })).toThrow(/hladiny: RAMEC/);
  });

  it('navrh-pdf-podklad 5: velká odpověď je stránkovaná (cursor) a drží rozpočet', () => {
    const many = Array.from({ length: 900 }, (_, i) => [
      seg(
        v(20 + (i % 30) * 10, 20 + Math.floor(i / 30) * 8),
        v(25 + (i % 30) * 10, 23 + Math.floor(i / 30) * 8),
      ),
    ]);
    const s = cleanSheet(sheet([path(many)]));
    const first = queryItems(s, [], {});
    expect(first.total).toBe(900);
    expect(JSON.stringify(first.items).length).toBeLessThanOrEqual(QUERY_BUDGET + 1000);
    expect(first.cursor).toBeDefined();
    const second = queryItems(s, [], { cursor: first.cursor ?? '' });
    expect(second.from).toBe(first.items.length);
    expect(second.items[0]?.['id']).not.toBe(first.items[0]?.['id']);
  });

  it('navrh-pdf-podklad 5: stránka jen s obrázkem → varování PDF bez vektorů', () => {
    const s = cleanSheet({ ...sheet([]), images: 1, layers: [] });
    expect(sheetSummary(s, findRegions(s)).warnings).toContain(WARN_NO_VECTORS);
  });
});
