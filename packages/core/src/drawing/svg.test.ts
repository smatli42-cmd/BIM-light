import { describe, expect, it } from 'vitest';
import { defaultPenTable } from '../style/pens.ts';
import type { Drawing } from './primitives.ts';
import { drawingToSvg } from './svg.ts';

const P = 'navrh-schodiste-2 / K0 (drawing.render)';
const source = { role: 'test' };
const box = { min: { x: 0, y: 0 }, max: { x: 10000, y: 5000 } };

describe(`${P}: kresba jádra → SVG jako na webu`, () => {
  it(`${P}: tloušťka čáry z tabulky per, čárkování podle typu čáry, osa y nahoru`, () => {
    const d: Drawing = {
      scale: 100,
      primitives: [
        {
          kind: 'line',
          points: [
            { x: 0, y: 0 },
            { x: 10000, y: 0 },
          ],
          closed: false,
          stroke: { pen: 7, color: '#000000', lineType: 'solid' },
          source,
        },
        {
          kind: 'line',
          points: [
            { x: 0, y: 5000 },
            { x: 10000, y: 5000 },
          ],
          closed: false,
          stroke: { pen: 1, color: '#000000', lineType: 'dashed' },
          source,
        },
      ],
    };
    const { svg, width, height } = drawingToSvg(d, { pens: defaultPenTable(), box, widthPx: 1000 });
    expect([width, height]).toEqual([1000, 500]);
    const widths = [...svg.matchAll(/stroke-width="([\d.]+)"/g)].map((m) => Number(m[1]));
    // Pero 7 (1,0 mm) je silnější než pero 1 (0,13 mm); plná čára bez čárkování, čárkovaná s ním.
    expect(widths[0]).toBeGreaterThan(widths[1] ?? Infinity);
    expect(svg.match(/stroke-dasharray/g)).toHaveLength(1);
    // Bod y = 0 modelu je dole obrázku.
    expect(svg).toContain('points="0,500 1000,500"');
  });

  it(`${P}: text v mm na papíře, otočení a znaky XML; šrafa jen výplní`, () => {
    const d: Drawing = {
      scale: 50,
      primitives: [
        {
          kind: 'text',
          at: { x: 5000, y: 2500 },
          text: '9 × 172 <&>',
          heightMm: 2.5,
          angle: Math.PI / 2,
          color: '#000000',
          source,
        },
      ],
    };
    const { svg } = drawingToSvg(d, { pens: defaultPenTable(), box, widthPx: 1000 });
    expect(svg).toContain('9 × 172 &lt;&amp;&gt;');
    expect(svg).toContain('rotate(-90)');
    // 2,5 mm × 50 × 0,1 px/mm = 12,5 px výška číslic.
    expect(svg).toContain('y="6.25"');
  });
});
