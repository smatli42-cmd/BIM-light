// AI scénář – grafika na dílci (navrh-atyp-nabytek-2 3.12, atyp A6) jen JSON voláními: piktogram na zásuvku, nahrané
// logo a nápis, úprava, výpis a úklid; podvržený soubor příkaz odmítne.
import { expect, it } from 'vitest';
import { LOGO_SVG } from '../asset/testing.ts';
import { must, start } from './scenario-helpers.ts';

const A6 = 'navrh-atyp-nabytek-2 3.12 / A6';

interface Graphics {
  cabinets: { id: string; graphics: { id: string; label: string; at: unknown; problem: string | null }[] }[];
  assets: { id: string; name: string; ok: boolean; usedBy: string[] }[];
  symbols: { key: string; name: string }[];
}

it(`AI scénář: ${A6}: piktogram, logo a frézovaný nápis na čelech zásuvek`, () => {
  const c = start();
  const call = (name: string, p: object) => c.ai.call<string[]>(name, p);
  const [cabinetId] = call('cabinet.create', {
    ...{ storeyId: c.storeyId, point: { x: 500, y: 500 }, width: 900, height: 800, depth: 500 },
  });
  call('cabinet.setSpace', { cabinetId, path: [], front: 'drawers', drawers: 3 });
  type Row = { id: string; boards: { id: string; name: string }[] };
  const fronts = must(c.ai.call<Row[]>('cabinet.list', {})[0]).boards.filter((b) =>
    b.name.startsWith('čelo'),
  );
  const graphics = () => c.ai.call<Graphics>('cabinet.graphics', { cabinetId });
  expect(graphics().symbols.map((s) => s.key)).toContain('plast');

  const host = (i: number) => must(fronts[i]).id;
  call('cabinet.addGraphic', { cabinetId, host: host(0), symbol: 'plast', technique: 'engrave', height: 90 });
  call('asset.add', { name: 'logo.svg', data: LOGO_SVG });
  const assetId = must(graphics().assets[0]).id;
  call('cabinet.addGraphic', { cabinetId, host: host(1), assetId, width: 300, left: 40, centerY: 0 });
  call('cabinet.addGraphic', {
    cabinetId,
    host: host(2),
    text: 'BAR',
    technique: 'mill',
    height: 60,
    depth: 3,
  });

  const list = () => must(graphics().cabinets[0]).graphics;
  expect(list().map((g) => [g.label, g.problem])).toEqual([
    ['piktogram plast', null],
    ['logo.svg', null],
    ['„BAR“', null],
  ]);
  const logo = must(list()[1]).id;
  call('cabinet.updateGraphic', { cabinetId, graphicId: logo, centerX: 0, technique: 'sticker' });
  expect(must(list()[1]).at).toMatchObject({ x: { from: 'center', mm: 0 } });
  call('cabinet.removeGraphic', { cabinetId, graphicIds: [logo] });
  expect(must(graphics().assets[0]).usedBy).toEqual([]);
  call('asset.remove', { assetId });
  expect(graphics().assets).toEqual([]);
  expect(() =>
    call('asset.add', { name: 'zly.svg', data: LOGO_SVG.replace('<svg', '<svg onload="alert(1)"') }),
  ).toThrow();
});
