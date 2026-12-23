// Písmo v PDF: převod textu na glyfy s vyrovnáním dvojic, šířka textu a záznam použitých znaků (vloží se jen ty).
// Znak, který písmo nemá, se složí z podobných („…“ = tři tečky); kopírování z PDF přesto vrátí původní znak.
import { glyphPath } from './outline.ts';
import type { MadeGlyph } from './subset.ts';
import { parseTrueType, type TrueType } from './truetype.ts';

/** Náhrady znaků tam, kde nestačí rozklad Unicode (uvozovky, zaškrtnutí). */
const LOOKS_LIKE: Readonly<Record<string, string>> = {
  '…': '...',
  '„': ',,',
  '“': "''",
  '”': "''",
  '‚': ',',
  '‘': "'",
  '’': "'",
  '‹': '<',
  '›': '>',
  '«': '<<',
  '»': '>>',
  '‐': '-',
  '‑': '-',
  '—': '-',
  '−': '-',
  '✓': 'v',
  '✔': 'v',
  '✕': 'x',
  '✗': 'x',
  '•': '·',
  '☐': '[]',
  '→': '->',
  '←': '<-',
  '\u00a0': ' ',
  '\u202f': ' ',
  '\u2009': ' ',
};
/** Znaky bez obrazu (řídicí, nulová mezera, značka pořadí bajtů) se vynechají. */
const visible = (ch: string): boolean => {
  const c = ch.codePointAt(0) ?? 0;
  return c >= 0x20 && !(c >= 0x200b && c <= 0x200f) && c !== 0x2060 && c !== 0xfeff;
};

export interface GlyphUse {
  readonly glyph: number;
  /** Šířka i s vyrovnáním k dalšímu glyfu (jednotky písma). */
  readonly step: number;
}

export interface ShapedText {
  readonly glyphs: readonly GlyphUse[];
  /** Šířka textu v násobcích velikosti písma. */
  readonly width: number;
}

export class PdfFont {
  readonly type: TrueType;
  /** Glyf → znak, který zastupuje. */
  readonly used = new Map<number, string>();
  readonly made: MadeGlyph[] = [];
  readonly missing = new Set<string>();
  /** Výška číslic k velikosti písma – podle ní se počítá velikost textu (jako na obrazovce). */
  readonly capRatio: number;
  private readonly known = new Map<string, number>();
  private readonly shaped = new Map<string, ShapedText>();

  constructor(data: Uint8Array) {
    this.type = parseTrueType(data);
    const zero = this.type.outline(this.type.glyph(0x30));
    this.capRatio = zero.byteLength ? zero.getInt16(8) / this.type.unitsPerEm : 0.72;
  }

  advance(glyph: number): number {
    return this.made[glyph - this.type.glyphs]?.advance ?? this.type.advance(glyph);
  }

  /** Glyf znaku; chybějící se složí, a když nejde, zapíše se mezi chybějící a nakreslí se otazník. */
  private glyphOf(ch: string): number {
    const hit = this.known.get(ch);
    if (hit !== undefined) return hit;
    const own = this.type.glyph(ch.codePointAt(0) ?? 0);
    // Dva znaky se stejným glyfem (mezera a pevná mezera) mají každý svůj, jinak by se kopíroval jen jeden z nich.
    const g = !own ? this.compose(ch) : this.used.has(own) ? this.add([own]) : own;
    this.known.set(ch, g);
    this.used.set(g, ch);
    return g;
  }

  private compose(ch: string): number {
    const plain = LOOKS_LIKE[ch] ?? ch.normalize('NFKD');
    let glyphs = [...plain].map((c) => this.type.glyph(c.codePointAt(0) ?? 0));
    if (plain === ch || glyphs.includes(0)) {
      this.missing.add(ch);
      glyphs = [this.type.glyph(0x3f)];
    }
    return this.add(glyphs);
  }

  /** Nový glyf z glyfů vedle sebe. */
  private add(glyphs: readonly number[]): number {
    let dx = 0;
    const parts = glyphs.map((glyph) => {
      const part = { glyph, dx };
      dx += this.type.advance(glyph);
      return part;
    });
    this.made.push({ parts, advance: dx });
    return this.type.glyphs + this.made.length - 1;
  }

  shape(text: string): ShapedText {
    const hit = this.shaped.get(text);
    if (hit) return hit;
    const ids = [...text.normalize('NFC').replace(/[\n\r\t]/g, ' ')]
      .filter(visible)
      .map((c) => this.glyphOf(c));
    const glyphs = ids.map((glyph, i): GlyphUse => {
      const next = ids[i + 1];
      const kern =
        next === undefined || Math.max(glyph, next) >= this.type.glyphs ? 0 : this.type.kern(glyph, next);
      return { glyph, step: this.advance(glyph) + kern };
    });
    const width = glyphs.reduce((n, g) => n + g.step, 0) / this.type.unitsPerEm;
    const out = { glyphs, width };
    this.shaped.set(text, out);
    return out;
  }

  /** Obrys glyfu v jednotkách písma (pro bílou lemovku). */
  path(glyph: number): string {
    const own = this.made[glyph - this.type.glyphs];
    if (!own) return glyphPath(this.type, glyph);
    return own.parts.map((p) => glyphPath(this.type, p.glyph, p.dx)).join('\n');
  }
}
