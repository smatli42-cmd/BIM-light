// Export PDF 3 (akceptační list): jednoduché logo SVG se do PDF zapíše vektorově, složitější předá hostitel jako PNG.
import { describe, expect, it } from 'vitest';
import { palette } from './colors.ts';
import { parseSvg, svgOps } from './svg.ts';
import { pathOps } from './svg-path.ts';

const svg = (body: string, attrs = 'viewBox="0 0 100 50"') =>
  `<?xml version="1.0"?><svg xmlns="http://www.w3.org/2000/svg" ${attrs}>${body}</svg>`;

describe('export PDF 3: logo SVG', () => {
  it('tvary převezmou barvy skupiny a rozměr z viewBox', () => {
    const s = parseSvg(
      svg('<g fill="#f00" stroke="black"><rect x="1" y="2" width="3" height="4"/></g><title>x</title>'),
    );
    expect(s).toMatchObject({ w: 100, h: 50, shapes: [{ fill: '#ff0000', stroke: '#000000', width: 1 }] });
    expect(svgOps(s!, palette('color')).split('\n').slice(0, 3)).toEqual([
      '1 0 0 rg',
      '0 0 0 RG 1 w 0 J 0 j [] 0 d',
      '1 2 m',
    ]);
    expect(svgOps(s!, palette('mono'))).toContain('0.298 0.298 0.298 rg');
  });

  it('text, přechod, styl ani posunutý viewBox převod neumí', () => {
    expect(parseSvg(svg('<text x="1">A</text>'))).toBeNull();
    expect(parseSvg(svg('<rect width="1" height="1" fill="url(#g)"/>'))).toBeNull();
    expect(parseSvg(svg('<rect width="1" height="1" style="fill:red"/>'))).toBeNull();
    expect(parseSvg(svg('<rect width="1" height="1"/>', 'viewBox="5 0 10 10"'))).toBeNull();
  });

  it('cesta: relativní body, zkrácené křivky a oblouk skončí ve správných bodech', () => {
    expect(pathOps('m1 1 2 0v3h-2z')).toBe('1 1 m\n3 1 l\n3 4 l\n1 4 l\nh');
    expect(pathOps('M0 0C0 1 1 2 2 2S4 3 4 4').split('\n')[2]).toBe('3 2 4 3 4 4 c');
    const arc = pathOps('M10 0A10 10 0 01 0 10').split('\n');
    expect(arc).toHaveLength(2);
    expect(arc[1]).toBe('10 5.523 5.523 10 0 10 c');
  });

  it('obrys loga je plný i po čárkované čáře výkresu a nulová tloušťka nekreslí nic (revize 2026-12-24 RV-2)', () => {
    const s = parseSvg(svg('<path d="M0 0L9 9" fill="none" stroke="black"/>'))!;
    expect(svgOps(s, palette('color'))).toContain('[] 0 d');
    const zero = parseSvg(svg('<path d="M0 0L9 9" fill="none" stroke="black" stroke-width="0"/>'))!;
    expect(svgOps(zero, palette('color'))).toBe('');
  });
});
