// Šrafy knihovny (základ 34) jako vzory SVG pro náhled typu: tvar šrafy z projektu, barvy náhledu z motivu
// (styles/layer-picture.css). Pás přes šířku vrstvy (izolace) dává jádro jako křivky – layer-shape.ts.
import {
  motifStrokes,
  type Hatch,
  type HatchFamily,
  type LineFamily,
  type MarkFamily,
  type MotifFamily,
  type Vec2,
  type WaveFamily,
} from '@bim-light/core';
import { PX_PER_PAPER_MM } from '../../render/line-width.ts';

/** Jedna dlaždice vzoru (px, y nahoru) a její natočení. */
interface Cell {
  readonly w: number;
  readonly h: number;
  readonly angle: number;
  readonly skew?: number;
  readonly body: string;
}

const n2 = (v: number) => String(Math.round(v * 100) / 100);
const move = (pts: readonly Vec2[], dx: number, dy: number, close = false) =>
  `M${pts.map((p) => `${n2(p.x + dx)} ${n2(p.y + dy)}`).join('L')}${close ? 'Z' : ''}`;

function lineCell(f: LineFamily, k: number): Cell {
  const dash = f.dash.map((d) => d * k);
  const period = dash.reduce((a, b) => a + b, 0);
  const h = f.spacing * k;
  const y = (((h / 2 + (f.shift ?? 0) * k) % h) + h) % h;
  const skew = f.offset && period ? (Math.atan(-f.offset / f.spacing) * 180) / Math.PI : 0;
  const dashed = period ? ` stroke-dasharray="${dash.map(n2).join(' ')}"` : '';
  return {
    w: period || h,
    h,
    angle: f.angle,
    ...(skew ? { skew } : {}),
    body: `<path class="hs"${dashed} d="M0 ${n2(y)}H${n2(period || h)}"/>`,
  };
}

/** Obrys značky o poloměru r se středem v počátku; null = kruh. */
function markPoints(f: MarkFamily, r: number): Vec2[][] | null {
  const at = (deg: number): Vec2 => {
    const a = (deg * Math.PI) / 180;
    return { x: r * Math.cos(a), y: r * Math.sin(a) };
  };
  if (f.shape === 'dot' || f.shape === 'circle') return null;
  if (f.shape === 'triangle') return [[at(90), at(210), at(330), at(90)]];
  if (f.shape === 'hexagon') return [[0, 60, 120, 180, 240, 300, 360].map(at)];
  if (f.shape === 'cross')
    return [
      [
        { x: -r, y: -r },
        { x: r, y: r },
      ],
      [
        { x: -r, y: r },
        { x: r, y: -r },
      ],
    ];
  return [
    [
      { x: -r, y: 0 },
      { x: r, y: 0 },
      { x: r * 0.4, y: r * 0.5 },
    ],
  ];
}

function markCell(f: MarkFamily, k: number): Cell {
  const [w, dy, sh, r] = [f.dx * k, f.dy * k, f.rowShift * k, (f.size * k) / 2];
  const own = markPoints(f, r);
  const one = (x: number, y: number) =>
    own
      ? `<path class="hs" d="${own.map((p) => move(p, x, y)).join('')}"/>`
      : `<circle class="${f.shape === 'dot' ? 'hd' : 'hs'}" cx="${n2(x)}" cy="${n2(y)}" r="${n2(r)}"/>`;
  // Druhá řada posunutá; značka přes okraj dlaždice se zopakuje na druhé straně.
  const row = (y: number, s: number) =>
    [-1, 0, 1].map((i) => w / 2 + s + i * w).flatMap((x) => (x > -r && x < w + r ? [one(x, y)] : []));
  return {
    w,
    h: 2 * dy,
    angle: f.angle,
    body: [...row(dy / 2, 0), ...row(1.5 * dy, sh % w)].join(''),
  };
}

function waveCell(f: WaveFamily, k: number): Cell {
  const [amp, wl, h] = [f.amplitude * k, f.wavelength * k, f.spacing * k];
  const n = f.form === 'sine' ? 16 : 2;
  const y = (i: number) =>
    f.form === 'sine' ? amp * Math.sin((2 * Math.PI * i) / n) : i % 2 === 0 ? -amp : amp;
  const pts = Array.from({ length: n + 3 }, (_, i) => ({ x: ((i - 1) * wl) / n, y: y(i + n - 1) }));
  const rows = [-1, 0, 1].map((j) => move(pts, 0, h / 2 + j * h)).join('');
  return { w: wl, h, angle: f.angle, body: `<path class="hs" d="${rows}"/>` };
}

function motifCell(f: MotifFamily, k: number): Cell {
  const [w, h] = [f.dx * k, 2 * f.dy * k];
  const flat = { ...f, angle: 0 };
  const strokes = motifStrokes(flat, { u0: 0, u1: f.dx, v0: 0, v1: 2 * f.dy });
  const scaled = strokes.map((s) => s.map((p) => ({ x: p.x * k, y: p.y * k })));
  return {
    w,
    h,
    angle: f.angle,
    body: `<path class="hs" d="${scaled.map((s) => move(s, 0, 0)).join('')}"/>`,
  };
}

function cellOf(f: HatchFamily, k: number): Cell | null {
  if (f.kind === 'lines') return lineCell(f, k);
  if (f.kind === 'marks') return markCell(f, k);
  if (f.kind === 'wave') return waveCell(f, k);
  return f.kind === 'motif' ? motifCell(f, k) : null;
}

/** Vzory šrafy a jejich jména (vrstva se jimi vyplní postupně); pás a plná výplň vzor nemají. */
export function hatchPatterns(h: Hatch, id: string, scale = 1): { defs: string; ids: string[] } {
  const k = PX_PER_PAPER_MM * scale;
  const cells = h.units === 'model' ? [] : h.families.flatMap((f) => cellOf(f, k) ?? []);
  const ids = cells.map((_, i) => `${id}-${i}`);
  const defs = cells.map((c, i) => {
    const skew = c.skew ? ` skewX(${n2(c.skew)})` : '';
    return (
      `<pattern id="${ids[i]}" width="${n2(c.w)}" height="${n2(c.h)}" patternUnits="userSpaceOnUse" ` +
      `patternTransform="rotate(${n2(-c.angle)}) scale(1 -1)${skew}">${c.body}</pattern>`
    );
  });
  return { defs: defs.join(''), ids };
}

export const isBand = (h: Hatch | undefined): boolean => !!h?.families.some((f) => f.kind === 'band');
