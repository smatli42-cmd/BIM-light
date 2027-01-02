// Text v PDF: opravdový text (jde hledat a kopírovat) s písmem vloženým jen v použitých znacích. Výška je výška
// číslic a velkých písmen jako na obrazovce, pod textem je bílá lemovka z obrysů písmen.
import type { Primitive } from '../drawing/primitives.ts';
import type { Vec2 } from '../geometry/index.ts';
import { num, type Content } from './content.ts';
import type { PdfFont, ShapedText } from './font/font.ts';

type TextPrimitive = Extract<Primitive, { kind: 'text' }>;

/** Šířka bílé lemovky kolem písmen (mm); na obrazovce 3 pixely. */
const HALO_MM = 0.5;
/** Tučné písmo bez vlastního řezu: obtah písmen jako v prohlížeči (podíl velikosti písma). */
const BOLD = 1 / 28;
/** Kurzíva bez vlastního řezu: zkosení. */
const SLANT = 0.25;

/** Písmo vybrané pro text: `synthetic` = řez se dělá obtahem nebo zkosením. */
export interface FontChoice {
  readonly font: PdfFont;
  /** Jméno písma ve zdrojích stránky. */
  readonly key: string;
  readonly synthBold: boolean;
  readonly synthItalic: boolean;
}

export interface TextResources {
  choose(family: string | undefined, bold: boolean, italic: boolean): FontChoice;
  /** Jméno obrysu glyfu ve zdrojích stránky. */
  glyph(f: FontChoice, glyph: number): string;
}

/** Text připravený k zápisu: písmo, glyfy a matice (počátek vlevo na účaří, osa y nahoru). */
export interface PlacedText {
  readonly choice: FontChoice;
  readonly shaped: ShapedText;
  readonly size: number;
  /** Bez lemovky barvy papíru. */
  readonly plain: boolean;
  readonly matrix: string;
  readonly corners: readonly Vec2[];
}

/** Prostrkaný text: mezera `gap` (násobek velikosti písma) za každým znakem, jako na obrazovce. */
function spaced(t: ShapedText, gap: number, font: PdfFont): ShapedText {
  const step = gap * font.type.unitsPerEm;
  return {
    glyphs: t.glyphs.map((g) => ({ ...g, step: g.step + step })),
    width: t.width + gap * t.glyphs.length,
  };
}

export class PdfText {
  constructor(private readonly res: TextResources) {}

  place(p: TextPrimitive, at: Vec2): PlacedText | null {
    const choice = this.res.choose(p.font, !!p.bold, !!p.italic);
    const plainText = choice.font.shape(p.text);
    if (!plainText.glyphs.length || !(p.heightMm > 0)) return null;
    // Zadaná výška platí i s obtahem tučného písma (tak ji měří i obrazovka).
    const size = p.heightMm / (choice.font.capRatio + (choice.synthBold ? BOLD / 2 : 0));
    const shaped = p.spacingMm ? spaced(plainText, p.spacingMm / size, choice.font) : plainText;
    const width = shaped.width * size;
    const x0 = p.align === 'left' ? 0 : p.align === 'right' ? -width : -width / 2;
    // Osa y papíru jde dolů: směr textu (c, −s), nahoru (−s, −c).
    const [c, s] = [Math.cos(p.angle), Math.sin(p.angle)];
    const point = (x: number, y: number): Vec2 => ({ x: at.x + c * x - s * y, y: at.y - s * x - c * y });
    const o = point(x0, -p.heightMm / 2);
    const k = choice.synthItalic ? SLANT : 0;
    const matrix = [c, -s, k * c - s, -k * s - c].map((v) => v.toFixed(5)).join(' ');
    const low = -p.heightMm;
    return {
      choice,
      shaped,
      size,
      plain: !!p.plain,
      matrix: `${matrix} ${num(o.x)} ${num(o.y)}`,
      corners: [point(x0, low), point(x0 + width, low), point(x0 + width, -low), point(x0, -low)],
    };
  }

  paint(out: Content, t: PlacedText, color: string): void {
    if (!t.plain) this.halo(out, t);
    out.fill(color);
    if (t.choice.synthBold) out.stroke(color, t.size * BOLD, [], 1);
    const upm = t.choice.font.type.unitsPerEm;
    const parts: string[] = [];
    let run = '';
    for (const g of t.shaped.glyphs) {
      run += g.glyph.toString(16).padStart(4, '0');
      const kern = g.step - t.choice.font.advance(g.glyph);
      if (!kern) continue;
      parts.push(`<${run}>`, num((-kern * 1000) / upm));
      run = '';
    }
    if (run) parts.push(`<${run}>`);
    const mode = t.choice.synthBold ? 2 : 0;
    out.raw(`BT /${t.choice.key} ${num(t.size)} Tf ${mode} Tr ${t.matrix} Tm [${parts.join(' ')}] TJ ET`);
  }

  private halo(out: Content, t: PlacedText): void {
    const k = t.size / t.choice.font.type.unitsPerEm;
    out.save();
    out.raw(`${t.matrix} cm ${k.toFixed(7)} 0 0 ${k.toFixed(7)} 0 0 cm`);
    out.stroke('#ffffff', HALO_MM / k + (t.choice.synthBold ? (t.size * BOLD) / k : 0), [], 1);
    let back = 0;
    for (const g of t.shaped.glyphs) {
      const name = this.res.glyph(t.choice, g.glyph);
      if (name) {
        if (back) out.raw(`1 0 0 1 ${num(back)} 0 cm`);
        out.raw(`/${name} Do`);
        back = 0;
      }
      back += g.step;
    }
    out.restore();
  }
}
