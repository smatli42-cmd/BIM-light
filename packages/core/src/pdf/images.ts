// Obrázky na výkrese (logo kanceláře): PNG a JPEG se vloží beze změny, jednoduché SVG se zapíše vektorově (svg.ts)
// a složitější (s textem, přechody) převede na PNG hostitel. Obrázek drží poměr stran a stojí uprostřed obdélníku.
import { readImageKey, type ImageFrame } from '../drawing/image-frame.ts';
import { JpegEmbedder, PngEmbedder, type PDFContext, type PDFRef } from 'pdf-lib';
import type { PaperImage } from '../sheet/title-block.ts';
import type { PdfPalette } from './colors.ts';
import { num, type Content } from './content.ts';
import { cleanJpeg, type CleanJpeg } from './jpeg.ts';
import type { PageResources } from './resources.ts';
import { parseSvg, svgOps } from './svg.ts';

interface Picture {
  readonly w: number;
  readonly h: number;
  readonly ref: PDFRef;
  readonly name: string;
  readonly vector: boolean;
  /** Otočení fotky podle Exif (matice v jednotkovém čtverci). */
  readonly turn?: readonly number[];
}

/** Data URL → druh, bajty a text (SVG); jiný zápis = null. */
export function readDataUrl(src: string): { type: string; bytes: Uint8Array; text: () => string } | null {
  const m = /^data:([^;,]+)[^,]*?(;base64)?,(.*)$/s.exec(src);
  if (!m) return null;
  const [type, body] = [(m[1] as string).toLowerCase(), m[3] as string];
  if (!m[2]) return { type, bytes: new Uint8Array(0), text: () => decodeURIComponent(body) };
  const bytes = fromBase64(body);
  // Bajty UTF-8 na text: jádro nemá TextDecoder (základ 9).
  const text = () =>
    decodeURIComponent([...bytes].map((b) => `%${(b | 0x100).toString(16).slice(1)}`).join(''));
  return { type, bytes, text };
}

const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';

function fromBase64(text: string): Uint8Array {
  const out: number[] = [];
  let [bits, n] = [0, 0];
  for (const c of text) {
    const v = ALPHABET.indexOf(c);
    if (v < 0) continue;
    bits = ((bits << 6) | v) & 0xffffff;
    n += 6;
    if (n >= 8) {
      n -= 8;
      out.push((bits >> n) & 255);
    }
  }
  return Uint8Array.from(out);
}

/** PNG k vložení; `tint` přebarví kresbu na jednu barvu, krytí bodů zůstane. */
async function pngOf(bytes: Uint8Array, tint: string | undefined): Promise<PngEmbedder> {
  const e = await PngEmbedder.for(bytes);
  if (!tint) return e;
  const rgb = [1, 3, 5].map((i) => parseInt(tint.slice(i, i + 2), 16));
  const { rgbChannel } = (e as unknown as { image: { rgbChannel: Uint8Array } }).image;
  for (let i = 0; i < rgbChannel.length; i++) rgbChannel[i] = rgb[i % 3] as number;
  return e;
}

export class PdfImages {
  private readonly done = new Map<string, Picture | null>();

  constructor(
    private readonly ctx: PDFContext,
    private readonly palette: PdfPalette,
    private readonly mono: boolean,
    private readonly notes: Set<string>,
    private readonly converted: ReadonlyMap<string, Uint8Array> | undefined,
  ) {}

  private async load(key: string): Promise<Picture | null> {
    const { src, tint } = readImageKey(key);
    const data = readDataUrl(src);
    const name = `I${this.done.size + 1}`;
    if (data?.type === 'image/svg+xml') {
      const svg = parseSvg(data.text());
      if (svg) {
        const dict = { Type: 'XObject', Subtype: 'Form', BBox: [0, 0, svg.w, svg.h], Resources: {} };
        const ref = this.ctx.register(this.ctx.flateStream(svgOps(svg, this.palette), dict));
        return { w: svg.w, h: svg.h, ref, name, vector: true };
      }
    }
    const png = this.converted?.get(src) ?? (data?.type === 'image/png' ? data.bytes : null);
    const jpeg = data?.type === 'image/jpeg' ? cleanJpeg(data.bytes) : null;
    if (!png && !jpeg) throw new Error('druh obrázku export neumí');
    const e = png ? await pngOf(png, tint) : await JpegEmbedder.for((jpeg as CleanJpeg).bytes);
    const [w, h] = !png && jpeg?.swapped ? [e.height, e.width] : [e.width, e.height];
    const turn = png ? undefined : jpeg?.turn;
    return { w, h, ref: await e.embedIntoContext(this.ctx), name, vector: false, ...(turn && { turn }) };
  }

  private async picture(src: string, what = 'Logo v razítku'): Promise<Picture | null> {
    const hit = this.done.get(src);
    if (hit !== undefined) return hit;
    const own = await this.load(src).catch((e: unknown) => {
      this.notes.add(`${what} se nepodařilo vložit (${e instanceof Error ? e.message : String(e)})`);
      return null;
    });
    this.done.set(src, own);
    return own;
  }

  /** Nakreslí obrázek do obdélníku papíru; černobíle se barvy bitmapy odbarví překrytím. */
  async paint(out: Content, page: PageResources, i: PaperImage, height: number): Promise<void> {
    const p = await this.picture(i.src);
    if (!p) return;
    const k = Math.min(i.rect.w / p.w, i.rect.h / p.h);
    const [w, h] = [p.w * k, p.h * k];
    const x = i.rect.x + (i.rect.w - w) / 2;
    const y = height - i.rect.y - i.rect.h + (i.rect.h - h) / 2;
    page.add('XObject', p.name, p.ref);
    out.save();
    // Bitmapa má jednotkový čtverec s osou y nahoru, vektorové logo vlastní jednotky s osou y dolů.
    const m = p.vector ? [k, 0, 0, k, x, y] : [w, 0, 0, -h, x, y + h];
    out.raw(`${m.map((v) => (Math.abs(v) < 1 ? v.toFixed(6) : num(v))).join(' ')} cm`);
    if (p.turn) out.raw(`${p.turn.join(' ')} cm`);
    out.raw(`/${p.name} Do`);
    out.restore();
    if (this.mono && !p.vector) this.desaturate(out, page, x, y, w, h);
  }

  /** Načte obrázky kresby předem: zápis kresby na stránku už na nic nečeká. */
  async prepare(srcs: Iterable<string>): Promise<void> {
    for (const src of new Set(srcs)) if (src) await this.picture(src, 'Obrázek v kresbě');
  }

  /** Nakreslí připravený obrázek do obdélníku (mm papíru, y dolů) přesně na jeho rozměr. */
  stretch(out: Content, page: PageResources, src: string, r: ImageFrame, opacity: number): void {
    const p = this.done.get(src);
    if (!p) return;
    page.add('XObject', p.name, p.ref);
    out.save();
    if (opacity < 1) out.alpha(opacity);
    const { at, u, v } = r;
    const place = [u.x, u.y, -v.x, -v.y, at.x + v.x, at.y + v.y];
    out.raw(`${place.map((n) => (n + 0).toFixed(4)).join(' ')} cm`);
    if (p.turn) out.raw(`${p.turn.join(' ')} cm`);
    out.raw(`/${p.name} Do`);
    if (opacity < 1) out.alpha(1);
    out.restore();
    if (!this.mono) return;
    const [x0, x1] = [Math.min(0, u.x) + Math.min(0, v.x), Math.max(0, u.x) + Math.max(0, v.x)];
    const [y0, y1] = [Math.min(0, u.y) + Math.min(0, v.y), Math.max(0, u.y) + Math.max(0, v.y)];
    this.desaturate(out, page, at.x + x0, at.y + y0, x1 - x0, y1 - y0);
  }

  private desaturate(out: Content, page: PageResources, x: number, y: number, w: number, h: number): void {
    const ref = this.ctx.register(this.ctx.obj({ Type: 'ExtGState', BM: 'Saturation' }));
    out.save();
    out.raw(`/${page.add('ExtGState', 'BW', ref)} gs`);
    out.fill('#808080');
    out.rect(x, y, w, h);
    out.raw('f');
    out.restore();
  }
}
