// SVG → plochy (atyp A6): projde strom prvků, složí posuny a barvy, převede výplně a tahy na plochy a normuje kresbu na
// šířku 1000 podle toho, co je opravdu nakreslené (prázdný okraj plátna by překážel přichycení k hraně desky).
import { polygonClip } from '../covering/robust-clip.ts';
import type { Vec2 } from '../geometry/index.ts';
import { budget, type Budget } from './limits.ts';
import { fillRegion, regionBox, shapesOf, strokeRegion, withoutOverlaps, type Region } from './regions.ts';
import { arcSegs, flatten, pathOf, type Seg, type SubPath } from './svg-path.ts';
import { BASE_STYLE, cssRules, styleOf, type CssRules, type SvgStyle } from './svg-style.ts';
import { parseSvg, type SvgNode } from './svg-xml.ts';
import { ART_WIDTH, refuse, SVG_MAX_POINTS, type Art } from './types.ts';

/** Afinní zobrazení [a b c d e f] jako v SVG. */
type Mat = readonly [number, number, number, number, number, number];
const ID: Mat = [1, 0, 0, 1, 0, 0];
const mul = (m: Mat, n: Mat): Mat => [
  m[0] * n[0] + m[2] * n[1],
  m[1] * n[0] + m[3] * n[1],
  m[0] * n[2] + m[2] * n[3],
  m[1] * n[2] + m[3] * n[3],
  m[0] * n[4] + m[2] * n[5] + m[4],
  m[1] * n[4] + m[3] * n[5] + m[5],
];
const apply = (m: Mat, p: Vec2): Vec2 => ({
  x: m[0] * p.x + m[2] * p.y + m[4],
  y: m[1] * p.x + m[3] * p.y + m[5],
});

function one(name: string, v: readonly number[]): Mat {
  const [a = 0, b, c = 0] = v;
  const rad = (a * Math.PI) / 180;
  if (name === 'matrix' && v.length === 6) return v as unknown as Mat;
  if (name === 'translate') return [1, 0, 0, 1, a, b ?? 0];
  if (name === 'scale') return [a, 0, 0, b ?? a, 0, 0];
  if (name === 'skewX') return [1, 0, Math.tan(rad), 1, 0, 0];
  if (name === 'skewY') return [1, Math.tan(rad), 0, 1, 0, 0];
  if (name !== 'rotate') return refuse('SVG je poškozené (neznámá transformace).');
  const turn: Mat = [Math.cos(rad), Math.sin(rad), -Math.sin(rad), Math.cos(rad), 0, 0];
  return b === undefined ? turn : mul(mul([1, 0, 0, 1, b, c], turn), [1, 0, 0, 1, -b, -c]);
}

/** Transformace čtené po závorkách – dlouhý nesmysl v atributu tak program nezdrží. */
function transformOf(text: string | undefined): Mat {
  if (!text || text.trim() === 'none') return ID;
  let m = ID;
  const parts = text.split(')');
  if (parts.pop()?.trim()) refuse(BAD_TRANSFORM);
  for (const part of parts) {
    const i = part.indexOf('(');
    const v = part
      .slice(i + 1)
      .split(/[\s,]+/)
      .filter(Boolean)
      .map(Number);
    if (i < 0 || !v.every(Number.isFinite)) refuse(BAD_TRANSFORM);
    m = mul(
      m,
      one(
        part
          .slice(0, i)
          .replace(/^[\s,]+/, '')
          .trimEnd(),
        v,
      ),
    );
  }
  return m;
}
const BAD_TRANSFORM = 'SVG je poškozené (transformace nejde přečíst).';

const num = (n: SvgNode, k: string): number => {
  const v = parseFloat(n.attrs[k] ?? '0');
  return Number.isFinite(v) && Math.abs(v) < 1e7 ? v : 0;
};

function ellipse(cx: number, cy: number, rx: number, ry: number): SubPath[] {
  if (rx <= 0 || ry <= 0) return [];
  const [a, b] = [
    { x: cx + rx, y: cy },
    { x: cx - rx, y: cy },
  ];
  const segs = [...arcSegs(a, rx, ry, 0, false, true, b), ...arcSegs(b, rx, ry, 0, false, true, a)];
  return [{ start: a, segs, closed: true }];
}

function rect(n: SvgNode): SubPath[] {
  const [x, y, w, h] = ['x', 'y', 'width', 'height'].map((k) => num(n, k)) as [
    number,
    number,
    number,
    number,
  ];
  if (w <= 0 || h <= 0) return [];
  const rx = Math.min(n.attrs['rx'] === undefined ? num(n, 'ry') : num(n, 'rx'), w / 2);
  const ry = Math.min(n.attrs['ry'] === undefined ? num(n, 'rx') : num(n, 'ry'), h / 2);
  if (rx <= 0 || ry <= 0) return pathOf(`M${x} ${y}h${w}v${h}h${-w}z`);
  const arc = (dx: number, dy: number) => `a${rx} ${ry} 0 0 1 ${dx} ${dy}`;
  const [iw, ih] = [w - 2 * rx, h - 2 * ry];
  return pathOf(
    `M${x + rx} ${y}h${iw}${arc(rx, ry)}v${ih}${arc(-rx, ry)}h${-iw}${arc(-rx, -ry)}v${-ih}${arc(rx, -ry)}z`,
  );
}

/** Obrysy prvku; prvek bez vlastní kresby = []. */
function outlines(n: SvgNode): SubPath[] {
  switch (n.name) {
    case 'path':
      return pathOf(n.attrs['d'] ?? '');
    case 'polygon':
    case 'polyline':
      return n.attrs['points']?.trim()
        ? pathOf(`M${n.attrs['points']}${n.name === 'polygon' ? 'z' : ''}`)
        : [];
    case 'line':
      return pathOf(`M${num(n, 'x1')} ${num(n, 'y1')}L${num(n, 'x2')} ${num(n, 'y2')}`);
    case 'rect':
      return rect(n);
    case 'circle':
      return ellipse(num(n, 'cx'), num(n, 'cy'), num(n, 'r'), num(n, 'r'));
    case 'ellipse':
      return ellipse(num(n, 'cx'), num(n, 'cy'), num(n, 'rx'), num(n, 'ry'));
    default:
      return [];
  }
}

/** Prvky, jejichž obsah se nekreslí. */
const SKIP = new Set([
  'defs',
  'symbol',
  'clipPath',
  'mask',
  'marker',
  'pattern',
  'metadata',
  'title',
  'desc',
  'style',
  'filter',
]);

interface Drawn {
  readonly paths: readonly SubPath[];
  readonly style: SvgStyle;
  readonly scale: number;
}

function collect(n: SvgNode, m: Mat, parent: SvgStyle, css: CssRules, out: Drawn[]): void {
  if (SKIP.has(n.name)) return;
  const style = styleOf(n, parent, css);
  if (style.hidden) return;
  const own = mul(m, transformOf(n.attrs['transform']));
  const at = (p: Vec2) => apply(own, p);
  const paths = outlines(n).map((s): SubPath => ({
    ...s,
    start: at(s.start),
    segs: s.segs.map((g): Seg => ({ to: at(g.to), ...(g.c && { c: [at(g.c[0]), at(g.c[1])] as const }) })),
  }));
  if (paths.length) out.push({ paths, style, scale: Math.sqrt(Math.abs(own[0] * own[3] - own[1] * own[2])) });
  for (const c of n.children) collect(c, own, style, css, out);
}

/** Obal řídicích bodů včetně tahů. */
function extent(list: readonly Drawn[]) {
  let [x0, y0, x1, y1] = [Infinity, Infinity, -Infinity, -Infinity];
  for (const d of list)
    for (const s of d.paths)
      for (const p of [s.start, ...s.segs.flatMap((g) => [...(g.c ?? []), g.to])])
        [x0, y0, x1, y1] = [Math.min(x0, p.x), Math.min(y0, p.y), Math.max(x1, p.x), Math.max(y1, p.y)];
  const size = Math.max(x1 - x0, y1 - y0);
  return Number.isFinite(size) && size > 0 && size < 1e9 ? { x0, y1, size } : null;
}

const EMPTY = 'V SVG není nic nakresleného.';
/** Tolik úseků tahu na jednu čáru knihovna spojí v rozumném čase. */
const MAX_STROKE = 3000;

function regionsOf(list: readonly Drawn[], limit: Budget) {
  const e = extent(list) ?? refuse(EMPTY);
  // Pracovní měřítko: obal 1000, y nahoru, ať přesnost knihovny a rozklad křivek nezávisí na jednotkách souboru.
  const k = ART_WIDTH / e.size;
  const to = (p: Vec2): Vec2 => ({ x: (p.x - e.x0) * k, y: (e.y1 - p.y) * k });
  let count = 0;
  let strokes = 0;
  return list.flatMap(({ paths, style, scale }) => {
    const rings = paths.map((s) => {
      const pts = flatten(
        {
          ...s,
          start: to(s.start),
          segs: s.segs.map((g): Seg => ({
            to: to(g.to),
            ...(g.c && { c: [to(g.c[0]), to(g.c[1])] as const }),
          })),
        },
        0.3,
      );
      if ((count += pts.length) > SVG_MAX_POINTS) refuse('SVG je příliš podrobné. Zjednodušte křivky.');
      const last = s.segs[s.segs.length - 1]?.to;
      return { pts, closed: s.closed || (last?.x === s.start.x && last.y === s.start.y) };
    });
    const out: { color: string; region: Region }[] = [];
    if (style.fill)
      out.push({
        color: style.fill,
        region: fillRegion(
          rings.map((r) => r.pts),
          style.evenOdd,
          limit,
        ),
      });
    const width = style.strokeWidth * scale * k;
    if (style.stroke && width > 0.05)
      for (const r of rings) {
        if ((strokes += r.pts.length) > MAX_STROKE)
          refuse('SVG má příliš mnoho čar. Převeďte tahy na plochy.');
        out.push({ color: style.stroke, region: strokeRegion(r.pts, r.closed, width, limit) });
      }
    return out.filter((x) => x.region.length);
  });
}

/** Kresba posunutá do počátku a zvětšená na šířku 1000 (vysoká na výšku 1000). */
function normalized(list: readonly { color: string; region: Region }[]): Art {
  const boxes = list.map((x) => regionBox(x.region));
  const [x0, y0] = [Math.min(...boxes.map((b) => b.x0)), Math.min(...boxes.map((b) => b.y0))];
  const [w, h] = [Math.max(...boxes.map((b) => b.x1)) - x0, Math.max(...boxes.map((b) => b.y1)) - y0];
  if (!(w > 0.1 && h > 0.1)) refuse(EMPTY);
  const k = ART_WIDTH / Math.max(w, h);
  const move = (m: Region): Region =>
    m.map((p) => p.map((r) => r.map(([x, y]): [number, number] => [(x - x0) * k, (y - y0) * k])));
  const shapes = list.flatMap((x) => shapesOf(x.color, move(x.region)));
  if (!shapes.length) refuse(EMPTY);
  const r2 = (v: number) => Math.round(v * 100) / 100;
  return { width: r2(w * k), height: r2(h * k), shapes };
}

/** Ořez plátnem `viewBox`: co je za okrajem, v prohlížeči není vidět. */
function canvas(
  root: SvgNode,
  list: readonly Drawn[],
  limit: Budget,
): readonly { color: string; region: Region }[] {
  const all = regionsOf(list, limit);
  const v = (root.attrs['viewBox'] ?? '')
    .split(/[\s,]+/)
    .filter(Boolean)
    .map(Number);
  const e = extent(list);
  if (v.length !== 4 || !v.every(Number.isFinite) || !e || !((v[2] as number) > 0 && (v[3] as number) > 0))
    return all;
  const k = ART_WIDTH / e.size;
  const [x0, x1] = [((v[0] as number) - e.x0) * k, ((v[0] as number) + (v[2] as number) - e.x0) * k];
  const [y0, y1] = [(e.y1 - (v[1] as number) - (v[3] as number)) * k, (e.y1 - (v[1] as number)) * k];
  const frame: Region = [
    [
      [
        [x0, y0],
        [x1, y0],
        [x1, y1],
        [x0, y1],
      ],
    ],
  ];
  return all.flatMap((x) => {
    const b = regionBox(x.region);
    if (b.x0 >= x0 - 0.5 && b.x1 <= x1 + 0.5 && b.y0 >= y0 - 0.5 && b.y1 <= y1 + 0.5) return [x];
    const region = polygonClip.intersection(x.region, frame);
    return region.length ? [{ ...x, region }] : [];
  });
}

/** Kresba z textu SVG; soubor, který nejde použít, = AssetError s důvodem. */
export function svgArt(source: string): Art {
  const root = parseSvg(source);
  const list: Drawn[] = [];
  collect(root, ID, BASE_STYLE, cssRules(root), list);
  const limit = budget();
  const all = canvas(root, list, limit);
  if (!all.length) refuse(EMPTY);
  return normalized(withoutOverlaps(all, limit));
}
