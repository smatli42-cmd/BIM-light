// Obrázky pro AI: rychlejší načtení písma nesmí změnit obraz (úklid 30. 12. 2026).
import { describe, expect, it } from 'vitest';
import { Resvg } from '@resvg/resvg-js';
import { drawingFonts, svgToPng } from './png.ts';

const T = 'STAV-ai / obrázky pro AI, úklid 2026-12-30';
const svg = (text: string) =>
  '<svg xmlns="http://www.w3.org/2000/svg" width="300" height="60" font-family="Arial, Helvetica, sans-serif">' +
  `<text x="5" y="25" font-size="16">${text}</text><text x="5" y="50" font-weight="bold">${text}</text></svg>`;

describe(T, () => {
  it(`${T}: obraz je stejný jako se všemi písmy systému`, () => {
    const s = svg('Příčka 125 – „stěna“ 12,5 m²');
    const all = new Resvg(s, {
      font: { loadSystemFonts: true, defaultFontFamily: 'Arial' },
      background: '#ffffff',
    });
    expect(svgToPng(s).equals(all.render().asPng())).toBe(true);
  });

  it(`${T}: znak, který Arial mít nemusí, hledá ve všech písmech`, () => {
    expect(drawingFonts(svg('✓ 家')).loadSystemFonts).toBe(true);
  });
});
