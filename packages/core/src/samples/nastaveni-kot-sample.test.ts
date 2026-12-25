import { describe, expect, it } from 'vitest';
import { sequentialIds } from '../ids/index.ts';
import { viewDimensionSettings } from '../dimension/look.ts';
import { styleItemSpec } from '../style/items/view-items.ts';
import { drawView } from '../view/draw-view.ts';
import { buildSample } from './build.ts';
import { findSample } from './index.ts';

describe('STAV-koty-nastaveni: ukázky', () => {
  it('STAV-koty-nastaveni: scéna nastaveni-kot – pracovní okno podle ČSN, pohled se šipkami v metrech', () => {
    const m = buildSample(findSample('nastaveni-kot')!, sequentialIds());
    const arrows = Object.values(m.views).find((v) => v.name === 'Kóty – šipky, m')!;
    expect(viewDimensionSettings(m.display, arrows)).toMatchObject({ marker: 'arrow', unit: 'm' });
    const numbers = drawView(m, arrows.id).primitives.flatMap((p) =>
      p.kind === 'text' && p.source.role === 'číslo kóty' ? [p.text] : [],
    );
    expect(numbers.length).toBeGreaterThan(0);
    expect(numbers.every((t) => /^\d+,\d\d$/.test(t))).toBe(true);
  });

  it('STAV-koty-nastaveni: ukázkový dům má styl s vlastním nastavením kót', () => {
    const m = buildSample(findSample('dum')!, sequentialIds());
    const s = Object.values(m.display.styles).find((x) => x.name === 'Projekt – kóty v m')!;
    expect(styleItemSpec(m.display, s, 'dimension.marker').options['shape']?.value).toBe('dot');
  });

  it('STAV-koty-nastaveni 17, 18: scéna pismo-kot – pohled s písmem Arial Narrow, čísla kót Times New Roman', () => {
    const m = buildSample(findSample('pismo-kot')!, sequentialIds());
    const v = Object.values(m.views).find((x) => x.name === 'Písmo – Arial Narrow')!;
    const texts = drawView(m, v.id).primitives.flatMap((p) => (p.kind === 'text' ? [p] : []));
    const dims = texts.filter((t) => t.source.role === 'číslo kóty');
    expect(dims.length).toBeGreaterThan(0);
    expect(dims.every((t) => t.font === 'Times New Roman' && t.bold)).toBe(true);
    expect(texts.filter((t) => !t.source.dimensionId).every((t) => t.font === 'Arial Narrow')).toBe(true);
  });
});
