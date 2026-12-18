// Čtečka PDF (navrh-pdf-podklad 4.1, PM1): stránku přečte pdf.js jako seznam operátorů a z něj sestaví
// podkladový list jádra (RawSheet) – cesty s hladinou (volitelný obsah PDF), barvou, tloušťkou a čárkováním,
// texty a počet obrázků. Souřadnice v mm papíru, počátek vlevo dole. Rozbor (čištění, oblasti) dělá jádro.
import type { RawLayer, RawPath, RawSeg, RawSheet, RawText } from '@bim-light/core';
import { getDocument, OPS } from 'pdfjs-dist/legacy/build/pdf.mjs';
import { apply, asMatrix, IDENTITY, mul, scaleOf, type Matrix } from './matrix.ts';
import { TextState, type FontLike } from './read-text.ts';

export type PdfDoc = Awaited<ReturnType<typeof getDocument>['promise']>;
type PdfPage = Awaited<ReturnType<PdfDoc['getPage']>>;

/** Prvky mimo hladiny v PDF, které hladiny má. */
export const NO_LAYER = '(bez hladiny)';
const MM = 25.4 / 72;

/** Otevře PDF z bajtů (kopie – pdf.js si pole přebírá). */
export async function openPdf(bytes: Uint8Array): Promise<PdfDoc> {
  return getDocument({ data: bytes.slice(), verbosity: 0 }).promise;
}

/** Hladiny dokumentu: id skupiny volitelného obsahu → název a viditelnost. */
export async function readLayers(doc: PdfDoc): Promise<Map<string, RawLayer>> {
  const out = new Map<string, RawLayer>();
  const config = await doc.getOptionalContentConfig();
  for (const [id, g] of config) out.set(id, { name: g.name ?? id, visible: g.visible });
  return out;
}

/** Matice stránka (body PDF) → mm papíru s osou y nahoru, včetně natočení stránky. */
export function pageMatrix(page: PdfPage): { m: Matrix; w: number; h: number } {
  const vp = page.getViewport({ scale: 1 });
  const flip: Matrix = [MM, 0, 0, -MM, 0, vp.height * MM];
  return { m: mul(flip, vp.transform as unknown as Matrix), w: vp.width * MM, h: vp.height * MM };
}

const hex = (c: number) => (Math.max(0, Math.min(255, Math.round(c))) | 0x100).toString(16).slice(1);

/** Barva z argumentů pdf.js: '#rrggbb', nebo čísla 0–255. */
export function colorArg(args: readonly unknown[]): string {
  const a = args[0];
  if (typeof a === 'string' && /^#[0-9a-f]{6}$/i.test(a)) return a.toLowerCase();
  const n = args.filter((x): x is number => typeof x === 'number');
  return n.length >= 3 ? `#${hex(n[0] as number)}${hex(n[1] as number)}${hex(n[2] as number)}` : '#000000';
}

interface Gfx {
  ctm: Matrix;
  stroke: string;
  fill: string;
  width: number;
  dash: readonly number[] | null;
}

const PAINT: Record<number, RawPath['paint'] | undefined> = {
  [OPS.stroke]: 'stroke',
  [OPS.closeStroke]: 'stroke',
  [OPS.fill]: 'fill',
  [OPS.eoFill]: 'fill',
  [OPS.fillStroke]: 'both',
  [OPS.eoFillStroke]: 'both',
  [OPS.closeFillStroke]: 'both',
  [OPS.closeEOFillStroke]: 'both',
};
const IMAGES = new Set<number>([
  OPS.paintImageXObject,
  OPS.paintInlineImageXObject,
  OPS.paintInlineImageXObjectGroup,
  OPS.paintImageXObjectRepeat,
  OPS.paintImageMaskXObject,
  OPS.paintImageMaskXObjectGroup,
]);
/** Počet čísel za kódem kresby v constructPath (moveTo, lineTo, curveTo, quadraticCurveTo, closePath). */
const DRAW_ARGS = [2, 2, 6, 4, 0];

/** Úseky z dat constructPath (souřadnice už v mm stránky po matici m). */
export function pathSegments(data: ArrayLike<number>, m: Matrix, close: boolean): RawSeg[][] {
  const subs: RawSeg[][] = [];
  let cur: RawSeg[] = [];
  let start: [number, number] = [0, 0];
  let at: [number, number] = [0, 0];
  const p = (x: number, y: number) => apply(m, x, y);
  const v = (q: [number, number]) => ({ x: q[0], y: q[1] });
  const lineTo = (q: [number, number]) => {
    if (q[0] !== at[0] || q[1] !== at[1]) cur.push({ a: v(at), b: v(q) });
    at = q;
  };
  for (let i = 0; i < data.length;) {
    const op = data[i++] as number;
    const n = (k: number) => data[i + k] as number;
    if (op === 0) {
      if (cur.length) subs.push(cur);
      cur = [];
      start = at = p(n(0), n(1));
    } else if (op === 1) lineTo(p(n(0), n(1)));
    else if (op === 2) {
      const b = p(n(4), n(5));
      cur.push({ a: v(at), c1: v(p(n(0), n(1))), c2: v(p(n(2), n(3))), b: v(b) });
      at = b;
    } else if (op === 3) {
      const c = p(n(0), n(1));
      const b = p(n(2), n(3));
      const c1 = v([at[0] + ((c[0] - at[0]) * 2) / 3, at[1] + ((c[1] - at[1]) * 2) / 3]);
      const c2 = v([b[0] + ((c[0] - b[0]) * 2) / 3, b[1] + ((c[1] - b[1]) * 2) / 3]);
      cur.push({ a: v(at), c1, c2, b: v(b) });
      at = b;
    } else if (op === 4) lineTo(start);
    i += DRAW_ARGS[op] ?? 0;
  }
  if (close && cur.length) lineTo(start);
  if (cur.length) subs.push(cur);
  return subs;
}

/** Čtení jedné stránky: projde seznam operátorů se stavem grafiky, hladin a textu. */
class PageReader {
  private g: Gfx = { ctm: IDENTITY, stroke: '#000000', fill: '#000000', width: 1, dash: null };
  private readonly stack: Gfx[] = [];
  private readonly oc: (string | null)[] = [];
  private readonly text = new TextState();
  readonly paths: RawPath[] = [];
  readonly texts: RawText[] = [];
  images = 0;

  constructor(
    private readonly page: Matrix,
    private readonly layers: Map<string, RawLayer>,
    private readonly fonts: (name: string) => FontLike | null,
  ) {}

  private layer(): string {
    for (let i = this.oc.length - 1; i >= 0; i--) {
      const id = this.oc[i];
      if (id) return this.layers.get(id)?.name ?? id;
    }
    return this.layers.size ? NO_LAYER : '';
  }

  private matrix(): Matrix {
    return mul(this.page, this.g.ctm);
  }

  step(fn: number, args: readonly unknown[]): void {
    if (this.gfx(fn, args) || this.textOp(fn, args)) return;
    if (fn === OPS.constructPath) this.construct(args);
    else if (fn === OPS.beginMarkedContentProps) this.oc.push(ocId(args));
    else if (fn === OPS.beginMarkedContent) this.oc.push(null);
    else if (fn === OPS.endMarkedContent) this.oc.pop();
    else if (IMAGES.has(fn)) this.images++;
  }

  private gfx(fn: number, args: readonly unknown[]): boolean {
    if (fn === OPS.save || fn === OPS.paintFormXObjectBegin) {
      this.stack.push(this.g);
      this.g = { ...this.g };
      const m = fn === OPS.paintFormXObjectBegin ? asMatrix(args[0]) : null;
      if (m) this.g.ctm = mul(this.g.ctm, m);
    } else if (fn === OPS.restore || fn === OPS.paintFormXObjectEnd) this.g = this.stack.pop() ?? this.g;
    else if (fn === OPS.transform) this.g.ctm = mul(this.g.ctm, asMatrix(args) ?? IDENTITY);
    else if (fn === OPS.setStrokeRGBColor) this.g.stroke = colorArg(args);
    else if (fn === OPS.setFillRGBColor) this.g.fill = colorArg(args);
    else if (fn === OPS.setLineWidth) this.g.width = Number(args[0]) || 0;
    else if (fn === OPS.setDash)
      this.g.dash = Array.isArray(args[0]) && args[0].length ? (args[0] as number[]) : null;
    else return false;
    return true;
  }

  private textOp(fn: number, args: readonly unknown[]): boolean {
    const t = this.text;
    if (fn === OPS.beginText) t.begin();
    else if (fn === OPS.setFont) {
      t.font = this.fonts(String(args[0]));
      t.size = Math.abs(Number(args[1]) || 0);
    } else if (fn === OPS.setTextMatrix) t.setMatrix(asMatrix(args[0]) ?? asMatrix(args) ?? IDENTITY);
    else if (fn === OPS.moveText) t.move(Number(args[0]), Number(args[1]));
    else if (fn === OPS.setLeadingMoveText) {
      t.setLeading(-Number(args[1]));
      t.move(Number(args[0]), Number(args[1]));
    } else if (fn === OPS.setLeading) t.setLeading(Number(args[0]));
    else if (fn === OPS.nextLine) t.nextLine();
    else if (fn === OPS.setCharSpacing) t.charSpacing = Number(args[0]) || 0;
    else if (fn === OPS.setWordSpacing) t.wordSpacing = Number(args[0]) || 0;
    else if (fn === OPS.setHScale) t.hScale = (Number(args[0]) || 100) / 100;
    else if (fn === OPS.setTextRise) t.rise = Number(args[0]) || 0;
    else if (fn === OPS.showText || fn === OPS.showSpacedText) this.show(args[0]);
    else if (fn === OPS.nextLineShowText) {
      t.nextLine();
      this.show(args[0]);
    } else if (fn === OPS.nextLineSetSpacingShowText) {
      t.wordSpacing = Number(args[0]) || 0;
      t.charSpacing = Number(args[1]) || 0;
      t.nextLine();
      this.show(args[2]);
    } else return false;
    return true;
  }

  private show(glyphs: unknown): void {
    if (!Array.isArray(glyphs)) return;
    const run = this.text.show(glyphs, this.matrix());
    if (!run) return;
    const { at, ...rest } = run;
    this.texts.push({ ...rest, layer: this.layer(), color: this.g.fill, at: { x: at[0], y: at[1] } });
  }

  private construct(args: readonly unknown[]): void {
    const paint = PAINT[Number(args[0])];
    const data = (args[1] as unknown[] | undefined)?.[0] as ArrayLike<number> | undefined;
    if (!paint || !data) return;
    const m = this.matrix();
    const close =
      args[0] === OPS.closeStroke || args[0] === OPS.closeFillStroke || args[0] === OPS.closeEOFillStroke;
    const subpaths = pathSegments(data, m, close);
    if (!subpaths.length) return;
    const k = scaleOf(m);
    const stroke = paint !== 'fill';
    this.paths.push({
      paint,
      subpaths,
      layer: this.layer(),
      color: stroke ? this.g.stroke : this.g.fill,
      width: this.g.width * k,
      dash: this.g.dash ? this.g.dash.map((d) => d * k) : null,
    });
  }
}

/** Id hladiny ze značky volitelného obsahu (OCG, u OCMD první skupina); jiná značka = null. */
function ocId(args: readonly unknown[]): string | null {
  const p = args[1] as { type?: string; id?: string; ids?: string[] } | null | undefined;
  if (args[0] !== 'OC' || !p) return null;
  return p.type === 'OCG' ? (p.id ?? null) : (p.ids?.[0] ?? null);
}

/** Stránka PDF → podkladový list (před čištěním). */
export async function readPage(
  doc: PdfDoc,
  pageNo: number,
  layers: Map<string, RawLayer>,
): Promise<RawSheet> {
  const page = await doc.getPage(pageNo);
  const ol = await page.getOperatorList({ intent: 'display' });
  const { m, w, h } = pageMatrix(page);
  const fonts = (name: string): FontLike | null =>
    page.commonObjs.has(name) ? (page.commonObjs.get(name) as FontLike) : null;
  const r = new PageReader(m, layers, fonts);
  ol.fnArray.forEach((fn, i) => r.step(fn, (ol.argsArray[i] ?? []) as unknown[]));
  return { size: { w, h }, layers: [...layers.values()], paths: r.paths, texts: r.texts, images: r.images };
}
