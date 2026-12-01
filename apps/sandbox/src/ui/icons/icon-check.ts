// Kontrola ikon podle pravidel stylu (koncepce rozhraní 6a): rozsah kresby v mřížce 24 s okrajem 2
// a převod vloženého SVG (vlastní varianta v galerii ikon) na tvary sady. Čisté funkce, bez DOM.
import { ICON_GRID } from './Icon.tsx';

export type Box = [number, number, number, number];
const ARGS: Record<string, number> = { M: 2, L: 2, H: 1, V: 1, C: 6, S: 4, Q: 4, T: 2, A: 7, Z: 0 };
const NUM = /-?(?:\d+\.?\d*|\.\d+)(?:e-?\d+)?/g;

/** Koncové body cesty SVG (bez kontrolních bodů a vydutí oblouků) – stačí na kontrolu okraje. */
export function pathPoints(d: string): [number, number][] {
  const pts: [number, number][] = [];
  let x = 0;
  let y = 0;
  for (const [, cmd = '', rest = ''] of d.matchAll(/([MLHVCSQTAZmlhvcsqtaz])([^MLHVCSQTAZmlhvcsqtaz]*)/g)) {
    const up = cmd.toUpperCase();
    const n = ARGS[up] ?? 0;
    const nums = (rest.match(NUM) ?? []).map(Number);
    if (n === 0) continue;
    if (nums.length === 0 || nums.length % n !== 0) throw new Error(`špatná cesta „${d}“`);
    const rel = cmd !== up;
    for (let i = 0; i < nums.length; i += n) {
      const a = nums.slice(i, i + n);
      const [px = 0, py = 0] = n === 1 ? [a[0], a[0]] : a.slice(n - 2);
      if (up === 'H') x = (rel ? x : 0) + px;
      else if (up === 'V') y = (rel ? y : 0) + py;
      else [x, y] = [(rel ? x : 0) + px, (rel ? y : 0) + py];
      pts.push([x, y]);
    }
  }
  return pts;
}

/** Obálka jednoho tvaru sady (path „d“, kruh „c:“, obdélník „r:“). */
export function shapeBox(d: string): Box {
  const nums = d.slice(2).split(',').map(Number);
  if (d.startsWith('c:')) {
    const [cx, cy, r] = nums as [number, number, number];
    return [cx - r, cy - r, cx + r, cy + r];
  }
  if (d.startsWith('r:')) {
    const [x, y, w, h] = nums as [number, number, number, number];
    return [x, y, x + w, y + h];
  }
  const pts = pathPoints(d);
  const xs = pts.map((p) => p[0]);
  const ys = pts.map((p) => p[1]);
  return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
}

export const ICON_MARGIN = 2;
const EPS = 0.05;

/** Tvary, které vybíhají z mřížky 24 přes ochranný okraj 2. */
export function outsideGrid(shapes: readonly string[]): string[] {
  const lo = ICON_MARGIN - EPS;
  const hi = ICON_GRID - ICON_MARGIN + EPS;
  return shapes.filter((d) => {
    const [x0, y0, x1, y1] = shapeBox(d);
    return x0 < lo || y0 < lo || x1 > hi || y1 > hi;
  });
}

const attr = (a: string, name: string): string | undefined =>
  new RegExp(`(?:^|\\s)${name}\\s*=\\s*["']([^"']*)["']`).exec(a)?.[1];
const n = (a: string, name: string) => Number(attr(a, name) ?? 0);

function points(a: string): string {
  const p = (attr(a, 'points') ?? '').match(NUM) ?? [];
  const pairs: string[] = [];
  for (let i = 0; i + 1 < p.length; i += 2) pairs.push(`${p[i]} ${p[i + 1]}`);
  return pairs.length ? `M${pairs.join('L')}` : '';
}

/** Jeden prvek SVG → tvar sady (nepodporovaný nebo prázdný = undefined). */
function toShape(tag: string, a: string): string | undefined {
  if (tag === 'path') return attr(a, 'd') || undefined;
  if (tag === 'circle') return `c:${n(a, 'cx')},${n(a, 'cy')},${n(a, 'r')}`;
  if (tag === 'rect') return `r:${n(a, 'x')},${n(a, 'y')},${n(a, 'width')},${n(a, 'height')},${n(a, 'rx')}`;
  if (tag === 'line') return `M${n(a, 'x1')} ${n(a, 'y1')}L${n(a, 'x2')} ${n(a, 'y2')}`;
  if (tag === 'polyline') return points(a) || undefined;
  if (tag === 'polygon') return points(a) ? `${points(a)}Z` : undefined;
  if (tag === 'ellipse') {
    const [cx, cy, rx, ry] = [n(a, 'cx'), n(a, 'cy'), n(a, 'rx'), n(a, 'ry')];
    return `M${cx - rx} ${cy}a${rx} ${ry} 0 1 0 ${2 * rx} 0a${rx} ${ry} 0 1 0 ${-2 * rx} 0`;
  }
  return undefined;
}

const COLOR_OK = /^(none|currentColor|transparent)$/i;

/** Upozornění podle pravidel stylu pro jeden prvek (výplň, barva, tah, posun). */
function elementWarnings(tag: string, a: string, warn: Set<string>) {
  const fill = attr(a, 'fill');
  if (fill && !/^(none|transparent)$/i.test(fill)) warn.add('výplň – ikona má být bez výplní (pravidlo 4)');
  const stroke = attr(a, 'stroke');
  if (stroke && !COLOR_OK.test(stroke)) warn.add('pevná barva čáry – jen currentColor (pravidlo 5)');
  if (attr(a, 'stroke-width')) warn.add('vlastní tloušťka čáry se nepoužije – tah dá program (pravidlo 2)');
  if (attr(a, 'transform')) warn.add(`posun / otočení (transform) u <${tag}> se nepoužije – kreslit bez něj`);
  if (attr(a, 'style')) warn.add('atribut style se nepoužije – barvy a tah dá program');
}

/**
 * Vložené SVG → tvary sady a upozornění podle pravidel stylu. Převezmou se jen čáry (path, circle, rect,
 * line, polyline, polygon, ellipse); text, obrázky, skripty a styly se zahodí. Barvu a tah dá program.
 */
/** Upozornění ke značce <svg>: mřížka (viewBox), výplň a barva čáry. */
function rootWarnings(a: string, warn: Set<string>) {
  const vb = attr(a, 'viewBox')
    ?.trim()
    .split(/[\s,]+/)
    .map(Number);
  if (!vb || vb.join(' ') !== `0 0 ${ICON_GRID} ${ICON_GRID}`)
    warn.add('viewBox není 0 0 24 24 (pravidlo 1)');
  const fill = attr(a, 'fill');
  if (fill && !/^(none|transparent)$/i.test(fill)) warn.add('výplň – ikona má být bez výplní (pravidlo 4)');
  const stroke = attr(a, 'stroke');
  if (stroke && !COLOR_OK.test(stroke)) warn.add('pevná barva čáry – jen currentColor (pravidlo 5)');
}

export function svgToShapes(svg: string): { shapes: string[]; warnings: string[] } {
  const warn = new Set<string>();
  const rootAttrs = /<svg\b([^>]*)>/i.exec(svg)?.[1];
  if (rootAttrs === undefined) return { shapes: [], warnings: ['chybí značka <svg>'] };
  rootWarnings(rootAttrs, warn);
  const shapes: string[] = [];
  for (const [, tag = '', a = ''] of svg.matchAll(/<(\w+)\b([^>]*)\/?>/g)) {
    const t = tag.toLowerCase();
    if (t === 'svg' || t === 'g' || t === 'title' || t === 'desc') continue;
    const s = toShape(t, a);
    if (s) {
      shapes.push(s);
      elementWarnings(t, a, warn);
    } else if (!['defs', 'style', 'script', 'image', 'text'].includes(t)) warn.add(`<${t}> se nepřevezme`);
    else warn.add(`<${t}> se nepřevezme (ikona jen z čar)`);
  }
  if (shapes.length === 0) warn.add('žádná čára – ikona je prázdná');
  try {
    if (outsideGrid(shapes).length) warn.add('kresba vybíhá z okraje 2 (rozsah 2–22, pravidlo 1)');
  } catch {
    warn.add('některá cesta (d) se nedá přečíst');
  }
  if (shapes.length > 8) warn.add(`${shapes.length} tvarů – ikona má mít nejvýš 3–5 tahů (pravidlo 7)`);
  return { shapes, warnings: [...warn] };
}
