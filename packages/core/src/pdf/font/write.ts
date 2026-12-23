// Zápis písma do PDF: složené písmo (Type0) s dvoubajtovými kódy = čísla glyfů, vložený TrueType jen s použitými
// glyfy, jejich šířky a převod glyf → znak (ToUnicode), díky kterému jde text hledat a kopírovat.
import { PDFString, type PDFContext, type PDFRef } from 'pdf-lib';
import type { PdfFont } from './font.ts';
import { subsetFont } from './subset.ts';

const hex = (n: number) => n.toString(16).padStart(4, '0');
const utf16 = (s: string) => Array.from({ length: s.length }, (_, i) => hex(s.charCodeAt(i))).join('');

function toUnicode(used: ReadonlyMap<number, string>): string {
  const rows = [...used].sort(([a], [b]) => a - b).map(([g, c]) => `<${hex(g)}> <${utf16(c)}>`);
  const blocks: string[] = [];
  for (let i = 0; i < rows.length; i += 100) {
    const part = rows.slice(i, i + 100);
    blocks.push(`${part.length} beginbfchar\n${part.join('\n')}\nendbfchar`);
  }
  return [
    '/CIDInit /ProcSet findresource begin',
    '12 dict begin',
    'begincmap',
    '/CIDSystemInfo << /Registry (Adobe) /Ordering (UCS) /Supplement 0 >> def',
    '/CMapName /Adobe-Identity-UCS def',
    '/CMapType 2 def',
    '1 begincodespacerange',
    '<0000> <ffff>',
    'endcodespacerange',
    ...blocks,
    'endcmap',
    'CMapName currentdict /CMap defineresource pop',
    'end',
    'end',
  ].join('\n');
}

/** Předpona podmnožiny písma: šest velkých písmen podle použitých glyfů. */
function subsetTag(used: Iterable<number>): string {
  let h = 7;
  for (const g of used) h = (h * 31 + g) % 26 ** 6;
  return Array.from({ length: 6 }, (_, i) => String.fromCharCode(65 + (Math.floor(h / 26 ** i) % 26))).join(
    '',
  );
}

export function writeFont(ctx: PDFContext, ref: PDFRef, font: PdfFont, family: string): void {
  const t = font.type;
  const k = 1000 / t.unitsPerEm;
  const glyphs = [...font.used.keys()].sort((a, b) => a - b);
  const name = `${subsetTag(glyphs)}+${family.replace(/[^A-Za-z0-9-]/g, '') || 'Pismo'}`;
  const file = subsetFont(
    t,
    glyphs.filter((g) => g < t.glyphs),
    font.made,
  );
  const FontFile2 = ctx.register(ctx.flateStream(file, { Length1: file.length }));
  const FontDescriptor = ctx.register(
    ctx.obj({
      Type: 'FontDescriptor',
      FontName: name,
      Flags: 4,
      FontBBox: t.box.map((v) => Math.round(v * k)),
      ItalicAngle: 0,
      Ascent: Math.round(t.ascent * k),
      Descent: Math.round(t.descent * k),
      CapHeight: Math.round(font.capRatio * 1000),
      StemV: 80,
      FontFile2,
    }),
  );
  const descendant = ctx.register(
    ctx.obj({
      Type: 'Font',
      Subtype: 'CIDFontType2',
      BaseFont: name,
      CIDSystemInfo: { Registry: PDFString.of('Adobe'), Ordering: PDFString.of('Identity'), Supplement: 0 },
      FontDescriptor,
      CIDToGIDMap: 'Identity',
      W: glyphs.flatMap((g) => [g, [Math.round(font.advance(g) * k * 100) / 100]]),
    }),
  );
  ctx.assign(
    ref,
    ctx.obj({
      Type: 'Font',
      Subtype: 'Type0',
      BaseFont: name,
      Encoding: 'Identity-H',
      DescendantFonts: [descendant],
      ToUnicode: ctx.register(ctx.flateStream(toUnicode(font.used))),
    }),
  );
}
