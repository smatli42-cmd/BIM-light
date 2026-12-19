// Scéna jednotný předmět J4 (navrh-jednotny-predmet J4, akceptační list docs/STAV-predmet.md).
import { describe, expect, it } from 'vitest';
import { legendDevices, legendRows } from '../electro/legend-rows.ts';
import { sequentialIds } from '../ids/index.ts';
import { buildSample, findSample } from './index.ts';

describe('navrh-jednotny-predmet J4: scéna předmět-funkce', () => {
  it('navrh-jednotny-predmet J4 8: dva bloky zásuvek ve stolech + dvě zásuvky na stěně = legenda Ks 4', () => {
    const m = buildSample(findSample('predmet-funkce')!, sequentialIds());
    const row = legendRows(m, legendDevices(m)).find((r) => r.typeId === 'et-socket');
    expect(row).toMatchObject({ count: 4, heights: '300 / 750', inFurniture: 2 });
    expect(Object.values(m.schedules).map((s) => s.source)).toContain('electro-legend');
  });
});
