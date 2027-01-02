// Kresba jádra → SVG (etapa K0: obrázek půdorysu a řezu pro AI; později i export). Stejná pravidla jako
// vykreslení na webu (apps/web/src/render): tloušťka čáry z tabulky per a měřítka (základ 32), čárkování
// podle typu čáry v mm na papíře (katalog typů čar), texty v mm na papíře (základ 29). Šrafy jen výplní
// (rozhodl Code: obrázek pro AI má být čitelný, vzor šrafy čtení tvaru nepomáhá). Jen text, bez DOM.
import { hasBridge } from './bridge.ts';
import { imageFrame } from './image-frame.ts';
import type { Vec2 } from '../geometry/index.ts';
import { lineDashMm } from '../line-type/fit.ts';
import { penWidthMm } from '../style/pens.ts';
import type { PenTable } from '../style/types.ts';
import type { Drawing, Primitive } from './primitives.ts';
import { paintOrder } from './paint-order.ts';

/** 1 mm na papíře = 96 / 25,4 px při 100 % (jako na obrazovce). */
const PX_PER_PAPER_MM = 96 / 25.4;
/** Obrázek pro AI je ostřejší než obrazovka při 100 % (čáry jako při dvojnásobném rozlišení). */
const LINE_BOOST = 2;
/** Nejkratší opakování čárkování v px – při malém zvětšení čárky nesplynou v plnou čáru. */
const MIN_PERIOD_PX = 8;
/** Poměr výšky číslic k velikosti písma (osifont, Arial ~0,72). */
const CAP_RATIO = 0.72;

export interface SvgOptions {
  readonly pens: PenTable;
  /** Výřez v mm modelu; souřadnice kresby (u řezu: x po čáře řezu, y = výška). */
  readonly box: { readonly min: Vec2; readonly max: Vec2 };
  /** Šířka obrázku v px (výška podle poměru výřezu). */
  readonly widthPx: number;
  readonly background?: string;
  /** Zesílení čar proti obrazovce při 100 %; výchozí 2 (ostrý obrázek pro AI). */
  readonly lineBoost?: number;
}

const esc = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const n = (v: number) => (Math.round(v * 100) / 100).toString();

function polylineLength(pts: readonly Vec2[], closed: boolean): number {
  let len = 0;
  const all = closed && pts.length > 2 ? [...pts, pts[0] as Vec2] : pts;
  for (let i = 1; i < all.length; i++) {
    const a = all[i - 1] as Vec2;
    const b = all[i] as Vec2;
    len += Math.hypot(b.x - a.x, b.y - a.y);
  }
  return len;
}

/** Převod souřadnic modelu na px obrázku (osa y nahoru → dolů). */
function frame(o: SvgOptions) {
  const w = Math.max(1, o.box.max.x - o.box.min.x);
  const h = Math.max(1, o.box.max.y - o.box.min.y);
  const k = o.widthPx / w;
  return {
    k,
    width: Math.round(o.widthPx),
    height: Math.max(1, Math.round(h * k)),
    at: (p: Vec2) => `${n((p.x - o.box.min.x) * k)},${n((o.box.max.y - p.y) * k)}`,
  };
}

type Frame = ReturnType<typeof frame>;

function line(p: Extract<Primitive, { kind: 'line' }>, f: Frame, o: SvgOptions, scale: number): string {
  if (p.points.length < 2) return '';
  const pts = p.points.map(f.at).join(' ');
  const width = Math.max(
    1,
    penWidthMm(o.pens, p.stroke.pen, scale) * PX_PER_PAPER_MM * (o.lineBoost ?? LINE_BOOST),
  );
  const dash = lineDashMm(p.stroke.lineType, polylineLength(p.points, p.closed) / scale);
  const pxPerPaperMm = scale * f.k;
  const period = dash.reduce((a, b) => a + b, 0) * pxPerPaperMm;
  const boost = period > 0 && period < MIN_PERIOD_PX ? MIN_PERIOD_PX / period : 1;
  const dashAttr = dash.length
    ? ` stroke-dasharray="${dash.map((d) => n(d * pxPerPaperMm * boost)).join(' ')}"`
    : '';
  const tag = p.closed ? 'polygon' : 'polyline';
  return `<${tag} points="${pts}" fill="none" stroke="${esc(p.stroke.color)}" stroke-width="${n(width)}"${dashAttr}/>`;
}

function fill(polygon: readonly Vec2[], color: string, opacity: number, f: Frame): string {
  if (polygon.length < 3) return '';
  const op = opacity < 1 ? ` fill-opacity="${n(opacity)}"` : '';
  const seam = opacity < 1 && hasBridge(polygon) ? '' : ` stroke="${esc(color)}" stroke-width="0.5"`;
  return `<polygon points="${polygon.map(f.at).join(' ')}" fill="${esc(color)}"${op}${seam}/>`;
}

/** Obrázek přebarvený na jednu barvu: krytí bodů zůstane. */
function tinted({ tint = '', ...p }: ImageOf, f: Frame): string {
  const id = `barva-${tint.replace(/[^0-9a-z]/gi, '')}`;
  return (
    `<filter id="${id}"><feFlood flood-color="${esc(tint)}"/><feComposite in2="SourceGraphic" operator="in"/></filter>` +
    `<g filter="url(#${id})">${image(p, f)}</g>`
  );
}

/** Jen obrázek uložený v projektu: adresa webu nebo souboru z cizího projektu se nenačte (bezpečnost 2026-12-30). */
const OWN_IMAGE = /^(data:image\/|blob:)/i;

type ImageOf = Extract<Primitive, { kind: 'image' }>;
function image(p: Extract<Primitive, { kind: 'image' }>, f: Frame): string {
  const at = (q: Vec2) => {
    const [x, y] = f.at(q).split(',').map(Number);
    return { x: x as number, y: y as number };
  };
  const r = OWN_IMAGE.test(p.src) ? imageFrame(p, at) : null;
  if (!r) return '';
  if (p.tint) return tinted(p, f);
  const op = p.transparency > 0 ? ` opacity="${n(1 - p.transparency / 100)}"` : '';
  const end = `preserveAspectRatio="none"${op} href="${esc(p.src)}"/>`;
  if (r.straight)
    return `<image x="${n(r.at.x)}" y="${n(r.at.y)}" width="${n(r.u.x)}" height="${n(r.v.y)}" ${end}`;
  // Natočený obrázek: jednotkový čtverec převedený maticí, šest desetinných míst kvůli přesnosti.
  const m = [r.u.x, r.u.y, r.v.x, r.v.y, r.at.x, r.at.y].map((v) => +v.toFixed(6)).join(' ');
  return `<image x="0" y="0" width="1" height="1" transform="matrix(${m})" ${end}`;
}

function text(p: Extract<Primitive, { kind: 'text' }>, f: Frame, scale: number, halo: string): string {
  const cap = p.heightMm * scale * f.k;
  if (cap < 3) return '';
  const [x, y] = f.at(p.at).split(',');
  const anchor = p.align === 'left' ? 'start' : p.align === 'right' ? 'end' : 'middle';
  const deg = n((-p.angle * 180) / Math.PI);
  const font = p.font ? ` font-family="${esc(p.font)}, Arial, sans-serif"` : '';
  const weight = (p.bold ? ' font-weight="bold"' : '') + (p.italic ? ' font-style="italic"' : '');
  const lem = p.plain ? '' : ` stroke="${esc(halo)}" stroke-width="3" paint-order="stroke"`;
  const space = p.spacingMm ? ` letter-spacing="${n(p.spacingMm * scale * f.k)}"` : '';
  return (
    `<text transform="translate(${x},${y}) rotate(${deg})" y="${n(cap / 2)}" font-size="${n(cap / CAP_RATIO)}" ` +
    `text-anchor="${anchor}"${weight}${font} fill="${esc(p.color)}"${lem}${space}>${esc(p.text)}</text>`
  );
}

/** SVG z kresby: výplně, pak šrafy (výplní), pak čáry a texty – stejné pořadí jako na webu. */
export function drawingToSvg(d: Drawing, o: SvgOptions): { svg: string; width: number; height: number } {
  const f = frame(o);
  // Pozadí obrázku (výchozí bílé jako papír) a stejnou barvou lem textů, aby čísla šla číst přes čáry.
  const bg = o.background ?? '#ffffff';
  const out: string[] = [];
  for (const p of paintOrder(d.primitives)) {
    if (p.kind === 'image') out.push(image(p, f));
    else if (p.kind === 'fill') out.push(fill(p.polygon, p.color, 1 - p.transparency / 100, f));
    else if (p.kind === 'hatch') out.push(p.fillColor ? fill(p.polygon, p.fillColor, 1, f) : '');
    else out.push(p.kind === 'line' ? line(p, f, o, d.scale) : text(p, f, d.scale, bg));
  }
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" width="${f.width}" height="${f.height}" ` +
    `viewBox="0 0 ${f.width} ${f.height}" font-family="Arial, Helvetica, 'DejaVu Sans', sans-serif">` +
    `<rect width="100%" height="100%" fill="${esc(bg)}"/>${out.filter(Boolean).join('')}</svg>`;
  return { svg, width: f.width, height: f.height };
}
