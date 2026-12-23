// Jednoduché SVG (logo) jako vektorová kresba PDF: cesty, obdélníky, kružnice, elipsy, čáry a mnohoúhelníky s výplní
// a obrysem. Text, přechody, styly a obrázky neumí – parseSvg pak vrátí null a logo se vloží jako bitmapa.
import type { PdfPalette } from './colors.ts';
import { num, rgb } from './content.ts';
import { pathOps, shapePath } from './svg-path.ts';

type Attrs = Readonly<Record<string, string>>;

export interface SvgShape {
  /** Data cesty v zápisu SVG. */
  readonly d: string;
  readonly fill: string | null;
  readonly evenOdd: boolean;
  readonly stroke: string | null;
  readonly width: number;
  readonly cap: number;
  readonly join: number;
}
export interface SvgImage {
  readonly w: number;
  readonly h: number;
  readonly shapes: readonly SvgShape[];
}

const GROUPS = new Set(['svg', 'g']);
const SHAPES = new Set(['path', 'rect', 'circle', 'ellipse', 'line', 'polyline', 'polygon']);
const SILENT = new Set(['title', 'desc', 'metadata']);
/** Vlastnosti, které by vektorový převod nakreslil jinak než prohlížeč. */
const UNKNOWN = ['style', 'class', 'transform', 'filter', 'mask', 'clip-path', 'opacity', 'fill-opacity',
  'stroke-opacity', 'stroke-dasharray', 'marker-start', 'marker-end', 'display', 'visibility']; // prettier-ignore

const NAMED: Readonly<Record<string, string>> = {
  black: '#000000',
  white: '#ffffff',
  red: '#ff0000',
  green: '#008000',
  blue: '#0000ff',
  gray: '#808080',
  grey: '#808080',
};

const color = (v: string): string | null | undefined => {
  const c = v.trim().toLowerCase();
  if (c === 'none' || c === 'transparent') return null;
  if (/^#[0-9a-f]{6}$/.test(c)) return c;
  if (/^#[0-9a-f]{3}$/.test(c)) return `#${[...c.slice(1)].map((x) => x + x).join('')}`;
  return NAMED[c];
};

function attributes(text: string): Attrs {
  const out: Record<string, string> = {};
  for (const m of text.matchAll(/([\w:.-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g))
    out[m[1] as string] = m[2] ?? m[3] ?? '';
  return out;
}

function shape(tag: string, a: Attrs): SvgShape | null {
  const d = shapePath(tag, a);
  const fill = color(a.fill ?? 'black');
  const stroke = color(a.stroke ?? 'none');
  const width = Number(a['stroke-width'] ?? 1);
  if (d === null || fill === undefined || stroke === undefined || !Number.isFinite(width)) return null;
  const pick = (v: string | undefined, names: readonly string[]) => Math.max(0, names.indexOf(v ?? ''));
  return {
    d,
    fill,
    stroke,
    width,
    evenOdd: a['fill-rule'] === 'evenodd',
    cap: pick(a['stroke-linecap'], ['butt', 'round', 'square']),
    join: pick(a['stroke-linejoin'], ['miter', 'round', 'bevel']),
  };
}

/** Rozměr obrázku z viewBox (počátek 0, 0); bez něj nebo s jiným poměrem stran = null. */
function size(a: Attrs): { w: number; h: number } | null {
  const box = (a.viewBox ?? `0 0 ${parseFloat(a.width ?? '')} ${parseFloat(a.height ?? '')}`)
    .trim()
    .split(/[\s,]+/)
    .map(Number);
  const [x, y, w, h] = box;
  if (x !== 0 || y !== 0 || !w || !h || !(w > 0) || !(h > 0)) return null;
  const [rw, rh] = [parseFloat(a.width ?? ''), parseFloat(a.height ?? '')];
  if (a.width?.includes('%') || a.height?.includes('%')) return { w, h };
  return rw > 0 && rh > 0 && Math.abs(rw / rh / (w / h) - 1) > 0.01 ? null : { w, h };
}

/** SVG → tvary; null = obsahuje něco, co převod neumí. */
export function parseSvg(text: string): SvgImage | null {
  const clean = text.replace(/<\?[\s\S]*?\?>|<!--[\s\S]*?-->|<!DOCTYPE[^>]*>/g, '');
  const stack: Attrs[] = [{}];
  const shapes: SvgShape[] = [];
  let page: { w: number; h: number } | null = null;
  let silent = 0;
  for (const m of clean.matchAll(/<(\/?)([\w:-]+)((?:"[^"]*"|'[^']*'|[^>"'])*?)(\/?)>/g)) {
    const [, end, tag, rest, single] = m as unknown as [string, string, string, string, string];
    if (SILENT.has(tag)) {
      if (!single) silent += end ? -1 : 1;
      continue;
    }
    if (silent) continue;
    if (!GROUPS.has(tag) && !SHAPES.has(tag)) return null;
    if (end) {
      if (GROUPS.has(tag)) stack.pop();
      continue;
    }
    const own = attributes(rest);
    if (UNKNOWN.some((k) => k in own)) return null;
    if (tag === 'svg') {
      if (page || !(page = size(own))) return null;
    }
    const all = { ...stack[stack.length - 1], ...own };
    if (GROUPS.has(tag)) {
      if (!single) stack.push(tag === 'svg' ? paintOnly(own) : all);
      continue;
    }
    const s = shape(tag, all);
    if (!s) return null;
    shapes.push(s);
  }
  return page && { ...page, shapes };
}

/** Z kořene se dědí jen barvy a čára, ne rozměry. */
const paintOnly = (a: Attrs): Attrs =>
  Object.fromEntries(Object.entries(a).filter(([k]) => /^(fill|stroke)/.test(k)));

/** Operátory PDF v jednotkách SVG (osa y dolů). */
export function svgOps(svg: SvgImage, palette: PdfPalette): string {
  return svg.shapes
    .flatMap((s) => {
      // Nulová tloušťka v SVG nekreslí nic, v PDF by byla vlasová čára.
      const stroke = s.width > 0 ? s.stroke : null;
      if (!s.fill && !stroke) return [];
      const paint = s.fill && stroke ? 'B' : s.fill ? 'f' : 'S';
      // Logo je vložený objekt a dědí čárkování předchozí čáry výkresu – obrys je vždy plný.
      const pen = `${num(s.width)} w ${s.cap} J ${s.join} j [] 0 d`;
      return [
        ...(s.fill ? [`${rgb(palette.fill(s.fill))} rg`] : []),
        ...(stroke ? [`${rgb(palette.line(stroke))} RG ${pen}`] : []),
        pathOps(s.d),
        paint + (s.fill && s.evenOdd ? '*' : ''),
      ];
    })
    .join('\n');
}
