// Obrázek v kresbě (navrh-situace 6.2, etapa S1): leží v pořadí, v jakém ho generátor dal, a do SVG jde s průhledností.
import { describe, expect, it } from 'vitest';
import { defaultPenTable } from '../style/pens.ts';
import { paintOrder } from './paint-order.ts';
import { COVER_ROLE, type Primitive } from './primitives.ts';
import { drawingToSvg } from './svg.ts';

const sq = [{ x: 0, y: 0 }, { x: 100, y: 0 }, { x: 100, y: 100 }, { x: 0, y: 100 }]; // prettier-ignore
const src = 'data:image/jpeg;base64,AAAA';
const image: Primitive = {
  kind: 'image',
  polygon: sq,
  src,
  transparency: 40,
  source: { role: 'letecký snímek' },
};
const line: Primitive = { kind: 'line', points: sq, closed: true, stroke: { pen: 1, color: '#000000', lineType: 'solid' }, source: { role: 'pod' } }; // prettier-ignore
const fill = (role: string): Primitive => ({ kind: 'fill', polygon: sq, color: '#ff0000', transparency: 0, source: { role } }); // prettier-ignore

describe('navrh-situace 6.2: obrázek v pořadí podkladů', () => {
  it('snímek zakryje, co je pod ním v seznamu; stavba s rolí podkladu zakryje snímek i čáry', () => {
    const roles = paintOrder([line, image, fill(COVER_ROLE), line]).map((p) => p.source.role);
    expect(roles).toEqual(['pod', 'letecký snímek', COVER_ROLE, 'pod']);
  });

  it('SVG: síla 60 % = krytí 0,6', () => {
    const { svg } = drawingToSvg({ scale: 100, primitives: [image] }, { pens: defaultPenTable(), widthPx: 100, box: { min: sq[0]!, max: sq[2]! } }); // prettier-ignore
    expect(svg).toMatch(/<image [^>]*opacity="0\.6"/);
    expect(svg).toContain(src);
  });

  it('bezpečnost 2026-12-30: obrázek z adresy nebo z disku se do SVG nedostane, jen uložený v projektu', () => {
    for (const from of ['https://cizi.test/x.png', '//cizi.test/x.png', 'C:/x.png', 'file:///x.png']) {
      const { svg } = drawingToSvg({ scale: 100, primitives: [{ ...image, src: from }] }, { pens: defaultPenTable(), widthPx: 100, box: { min: sq[0]!, max: sq[2]! } }); // prettier-ignore
      expect(svg).not.toContain('<image');
    }
  });
});
