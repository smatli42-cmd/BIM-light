// Textový stav PDF (navrh-pdf-podklad 4.1): matice textu a řádku, písmo, mezery a posun po každém znaku – jako
// kreslení textu v pdf.js. Texty čteme ze seznamu operátorů, protože jen tam víme hladinu (getTextContent ji
// nenese).
import { apply, IDENTITY, mul, vecLen, type Matrix } from './matrix.ts';

/** Znak ze seznamu operátorů pdf.js (Glyph), nebo číslo = posun v tisícinách písma. */
type GlyphLike = { unicode?: string; width?: number; isSpace?: boolean } | number | null;

/** Písmo z commonObjs pdf.js (stačí matice písma). */
export interface FontLike {
  fontMatrix?: readonly number[];
  vertical?: boolean;
}

/** Přečtený úsek textu ve stránkových souřadnicích (mm, y nahoru). */
export interface TextRun {
  str: string;
  at: [number, number];
  angle: number;
  height: number;
  width: number;
}

export class TextState {
  private tm: Matrix = IDENTITY;
  private x = 0;
  private y = 0;
  private lineX = 0;
  private lineY = 0;
  private leading = 0;
  charSpacing = 0;
  wordSpacing = 0;
  hScale = 1;
  rise = 0;
  size = 0;
  font: FontLike | null = null;

  begin(): void {
    this.tm = IDENTITY;
    this.x = this.lineX = 0;
    this.y = this.lineY = 0;
  }

  setMatrix(m: Matrix): void {
    this.tm = m;
    this.x = this.lineX = 0;
    this.y = this.lineY = 0;
  }

  setLeading(tl: number): void {
    this.leading = tl;
  }

  move(tx: number, ty: number): void {
    this.x = this.lineX += tx;
    this.y = this.lineY += ty;
  }

  nextLine(): void {
    this.move(0, -this.leading);
  }

  /** Úsek textu: počátek, směr a výška po matici `page` (stránka × CTM); posune pozici za poslední znak. */
  show(glyphs: readonly GlyphLike[], page: Matrix): TextRun | null {
    const m = mul(page, this.tm);
    const start: [number, number] = [this.x, this.y + this.rise];
    const fm = this.font?.fontMatrix?.[0] ?? 0.001;
    let str = '';
    for (const g of glyphs) {
      if (g === null) continue;
      if (typeof g === 'number') {
        this.x -= (g * this.size * this.hScale) / 1000;
        continue;
      }
      str += g.unicode ?? '';
      const spacing = this.charSpacing + (g.isSpace ? this.wordSpacing : 0);
      this.x += ((g.width ?? 0) * fm * this.size + spacing) * this.hScale;
    }
    const text = str.trim();
    if (!text || this.font?.vertical) return null;
    const dir = vecLen(m, 1, 0);
    return {
      str: text,
      at: apply(m, start[0], start[1]),
      angle: (Math.atan2(m[1], m[0]) * 180) / Math.PI,
      height: this.size * vecLen(m, 0, 1),
      width: Math.abs(this.x - start[0]) * dir,
    };
  }
}
