// AI scénář importu DXF (docs/navrh-znacky-2d.md kap. 12, etapa Z4): AI si soubor prohlédne, načte vybrané
// bloky jako značky se zvolenou velikostí a pery a vloží je – stejnými příkazy jako dialog v programu.
import { describe, expect, it } from 'vitest';
import { UKAZKA_DXF } from '../samples/dxf-ukazka.ts';
import { must, start } from './scenario-helpers.ts';

interface Info {
  units: string;
  kind: string;
  sources: { block: string; width: number; height: number; suggested: boolean; direction: string | null }[];
  lines: { layer: string; color: string; pen: number }[];
}

describe('AI scénář: import DXF (navrh-znacky-2d / Z4)', () => {
  it('navrh-znacky-2d / Z4: dxf.inspect → dxf.import → symbol.place', () => {
    const c = start();
    const info = c.ai.call<Info>('dxf.inspect', { content: UKAZKA_DXF });
    expect(info).toMatchObject({ units: 'mm', kind: 'model' });
    const wc = must(info.sources.find((s) => s.block === 'WC_pudorys'));
    expect(wc).toMatchObject({ width: 360, height: 680, suggested: true, direction: 'top' });
    expect(info.lines.find((l) => l.layer === 'OBRYS')).toMatchObject({ pen: 4, color: '#000000' });

    const [id] = c.ai.call<string[]>('dxf.import', {
      content: UKAZKA_DXF,
      blocks: ['WC_pudorys'],
      category: 'sc-sanitary-2d',
      width: 400,
      lineMap: [{ from: { layer: 'DETAIL' }, pen: 1, color: '#808080' }],
    });
    type Lib = { symbols: { id: string; name: string; category: string; width: number }[] };
    const mine = c.ai.call<Lib>('symbolLibrary.list').symbols.find((s) => s.id === id);
    expect(mine).toMatchObject({ name: 'WC_pudorys', category: 'sc-sanitary-2d', width: 400 });

    c.ai.call('symbol.place', { storeyId: c.storeyId, blockId: id, at: { x: 1000, y: 500 } });
    const list = c.ai.call<{ symbols: { name: string }[] }>('symbol.list', { storeyId: c.storeyId });
    expect(list.symbols.map((s) => s.name)).toEqual(['WC_pudorys']);
  });
});
