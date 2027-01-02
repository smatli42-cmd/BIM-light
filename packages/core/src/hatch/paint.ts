// Kreslení šrafy z dat (základ 34): rodiny čar, značek, vlnovek a motivů v rastru se společným počátkem.
// Rozměry jsou mm na papíře, na jednotky plochy je převádí `pxPerMm`. Kreslí do již oříznuté plochy přes `HatchPen`:
// obrazovka předá canvas, export do PDF svoje pero, takže šrafa vypadá všude stejně.
import type { Vec2 } from '../geometry/index.ts';
import { coilCurve } from './band.ts';
import { MAX_MOTIF_CELLS, motifCells, motifStrokes } from './motif.ts';
import type { HatchPen } from './pen.ts';
import type {
  BandFamily,
  Hatch,
  HatchFamily,
  LineFamily,
  MarkFamily,
  MotifFamily,
  WaveFamily,
} from './types.ts';

/** Souřadnice ve středu pixelu obrazovky (pro vodorovné a svislé čáry tloušťky 1 pixel). */
export function snapToPixel(x: number, dpr: number): number {
  return (Math.floor(x * dpr) + 0.5) / dpr;
}

type Ctx = HatchPen;

export interface PaintRect {
  readonly x0: number;
  readonly y0: number;
  readonly x1: number;
  readonly y1: number;
}

/** Obdélník v px, který se má pokrýt. */
export interface PaintArea extends PaintRect {
  /** Počátek rastru v px. */
  readonly origin: Vec2;
  readonly pxPerMm: number;
  /**
   * Pás přes šířku vrstvy (rodina „band“) kreslit přes kratší stranu obdélníku (náhledy). Výkres ho
   * nekreslí zde, ale z hotových křivek jádra (`false`).
   */
  readonly bands?: boolean;
  /**
   * Co je z plochy vidět (px, celé plátno). Kreslí se jen tam; rastr, čárkování i mez MAX_ITEMS jdou dál podle celé
   * plochy, takže obraz je stejný. Řez 1 : 5 má v jedné stěně desítky tisíc značek a na obrazovce z nich pár set.
   */
  readonly visible?: PaintRect;
  /** Pixely obrazovky na CSS px: vodorovné a svislé čáry se položí do středu pixelu (ostré). */
  readonly pixel?: number;
}

const MAX_ITEMS = 40000;
/** Okraj kolem viditelné části (mm na papíře): značka nebo motiv, který do ní zasahuje zvenku. */
const MARGIN_MM = 8;
/** Po tolika uzavřených značkách se cesta nakreslí a začne nová: `closePath` prochází v Chromiu celou cestu znovu. */
const MARKS_IN_PATH = 400;

/** Lokální rámec rodiny: směr osy x (obrazovka má y dolů, úhel je proti směru hodin). */
function frame(angleDeg: number) {
  const a = (angleDeg * Math.PI) / 180;
  const ex = { x: Math.cos(a), y: -Math.sin(a) };
  const ey = { x: -ex.y, y: ex.x };
  return { ex, ey };
}

/** Rozsah obdélníku v lokálních souřadnicích (px) vůči počátku. */
function rangeOf(area: PaintRect, origin: Vec2, ex: Vec2, ey: Vec2) {
  const pts = [
    [area.x0, area.y0],
    [area.x1, area.y0],
    [area.x0, area.y1],
    [area.x1, area.y1],
  ].map(([x, y]) => ({ x: (x as number) - origin.x, y: (y as number) - origin.y }));
  const u = pts.map((p) => p.x * ex.x + p.y * ex.y);
  const v = pts.map((p) => p.x * ey.x + p.y * ey.y);
  return { u0: Math.min(...u), u1: Math.max(...u), v0: Math.min(...v), v1: Math.max(...v) };
}

/** Viditelná část plochy s okrajem; bez `visible` celá plocha, null = nic z ní vidět není. */
function shownRect(area: PaintArea): PaintRect | null {
  const { visible: v } = area;
  if (!v) return area;
  const m = MARGIN_MM * area.pxPerMm;
  const [x0, y0] = [Math.max(area.x0, v.x0 - m), Math.max(area.y0, v.y0 - m)];
  const [x1, y1] = [Math.min(area.x1, v.x1 + m), Math.min(area.y1, v.y1 + m)];
  return x0 <= x1 && y0 <= y1 ? { x0, y0, x1, y1 } : null;
}

/** Rozsah celé plochy (rastr, meze) a její viditelné části (co se kreslí) v rámci rodiny. */
function ranges(area: PaintArea, ex: Vec2, ey: Vec2) {
  const all = rangeOf(area, area.origin, ex, ey);
  const rect = shownRect(area);
  return { all, shown: rect && rect !== area ? rangeOf(rect, area.origin, ex, ey) : all };
}

const at = (area: PaintArea, ex: Vec2, ey: Vec2, u: number, v: number): Vec2 => ({
  x: area.origin.x + ex.x * u + ey.x * v,
  y: area.origin.y + ex.y * u + ey.y * v,
});

/** Vodorovnou nebo svislou úsečku posune do středu pixelu obrazovky; šikmé nechá být. */
function snapAxis(area: PaintArea, a: Vec2, b: Vec2): [Vec2, Vec2] {
  const d = area.pixel;
  if (!d) return [a, b];
  if (Math.abs(a.y - b.y) < 1e-6) {
    const y = snapToPixel(a.y, d);
    return [
      { ...a, y },
      { ...b, y },
    ];
  }
  if (Math.abs(a.x - b.x) < 1e-6) {
    const x = snapToPixel(a.x, d);
    return [
      { ...a, x },
      { ...b, x },
    ];
  }
  return [a, b];
}

function paintLines(ctx: Ctx, f: LineFamily, area: PaintArea) {
  const { ex, ey } = frame(f.angle);
  const s = f.spacing * area.pxPerMm;
  const shift = (f.shift ?? 0) * area.pxPerMm;
  const { all: r, shown } = ranges(area, ex, ey);
  if ((r.v1 - r.v0) / s > MAX_ITEMS) return;
  const dash = f.dash.map((d) => d * area.pxPerMm);
  const period = dash.reduce((a, b) => a + b, 0);
  ctx.setLineDash(dash);
  ctx.beginPath();
  for (let k = Math.floor(shown.v0 / s); k <= Math.ceil(shown.v1 / s); k++) {
    const from = r.u0 - ((f.offset * area.pxPerMm * k) % (period || 1));
    // Začátek čáry se posune k viditelné části o celé čárky, ať čárkování zůstane na místě.
    const skip = Math.max(0, shown.u0 - from);
    const u0 = from + (period ? Math.floor(skip / period) * period : skip);
    const v = k * s + shift;
    const [a, b] = snapAxis(area, at(area, ex, ey, u0, v), at(area, ex, ey, shown.u1, v));
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
  }
  ctx.lineDashOffset = period ? -(r.u0 % period) : 0;
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.lineDashOffset = 0;
}

function shape(ctx: Ctx, f: MarkFamily, c: Vec2, r: number, ex: Vec2, ey: Vec2) {
  const p = (u: number, v: number) => ({ x: c.x + ex.x * u + ey.x * v, y: c.y + ex.y * u + ey.y * v });
  const poly = (pts: Vec2[]) => {
    pts.forEach((q, i) => (i ? ctx.lineTo(q.x, q.y) : ctx.moveTo(q.x, q.y)));
    ctx.closePath();
  };
  if (f.shape === 'dot' || f.shape === 'circle') {
    ctx.moveTo(c.x + r, c.y);
    ctx.arc(c.x, c.y, r, 0, Math.PI * 2);
  } else if (f.shape === 'triangle') poly([p(0, r), p(-r * 0.87, -r / 2), p(r * 0.87, -r / 2)]);
  else if (f.shape === 'hexagon')
    poly([0, 1, 2, 3, 4, 5].map((i) => p(r * Math.cos(i * 1.047), r * Math.sin(i * 1.047))));
  else if (f.shape === 'cross') {
    const [a, b, c2, d] = [p(-r, -r), p(r, r), p(-r, r), p(r, -r)];
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.moveTo(c2.x, c2.y);
    ctx.lineTo(d.x, d.y);
  } else {
    const [a, b, l, rr] = [p(-r, 0), p(r, 0), p(r * 0.4, r * 0.5), p(r * 0.4, -r * 0.5)];
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.lineTo(l.x, l.y);
    ctx.moveTo(b.x, b.y);
    ctx.lineTo(rr.x, rr.y);
  }
}

function paintMarks(ctx: Ctx, f: MarkFamily, area: PaintArea) {
  const { ex, ey } = frame(f.angle);
  const [dx, dy, sh] = [f.dx, f.dy, f.rowShift].map((v) => v * area.pxPerMm) as [number, number, number];
  const { all: rg, shown } = ranges(area, ex, ey);
  if (((rg.u1 - rg.u0) / dx) * ((rg.v1 - rg.v0) / dy) > MAX_ITEMS) return;
  const r = (f.size * area.pxPerMm) / 2;
  const closed = f.shape === 'triangle' || f.shape === 'hexagon';
  let count = 0;
  ctx.beginPath();
  for (let j = Math.floor(shown.v0 / dy) - 1; j <= Math.ceil(shown.v1 / dy) + 1; j++) {
    const shift = Math.abs(j) % 2 === 1 ? sh : 0;
    for (let i = Math.floor(shown.u0 / dx) - 1; i <= Math.ceil(shown.u1 / dx) + 1; i++) {
      if (closed && ++count % MARKS_IN_PATH === 0) {
        ctx.stroke();
        ctx.beginPath();
      }
      shape(ctx, f, at(area, ex, ey, i * dx + shift, j * dy), r, ex, ey);
    }
  }
  if (f.shape === 'dot') ctx.fill();
  else ctx.stroke();
}

function paintWave(ctx: Ctx, f: WaveFamily, area: PaintArea) {
  const { ex, ey } = frame(f.angle);
  const [amp, wl, s] = [f.amplitude, f.wavelength, f.spacing].map((v) => v * area.pxPerMm) as [
    number,
    number,
    number,
  ];
  const { all: rg, shown } = ranges(area, ex, ey);
  const step = f.form === 'zigzag' ? wl / 2 : wl / 12;
  if (((rg.u1 - rg.u0) / step) * ((rg.v1 - rg.v0) / s) > MAX_ITEMS) return;
  const y = (u: number) =>
    f.form === 'sine'
      ? amp * Math.sin((2 * Math.PI * u) / wl)
      : Math.round((2 * u) / wl) % 2 === 0
        ? -amp
        : amp;
  ctx.beginPath();
  for (let j = Math.floor(shown.v0 / s) - 1; j <= Math.ceil(shown.v1 / s) + 1; j++) {
    const u0 = Math.floor(shown.u0 / wl) * wl;
    for (let u = u0; u <= shown.u1 + wl; u += step) {
      const q = at(area, ex, ey, u, j * s + y(u));
      if (u === u0) ctx.moveTo(q.x, q.y);
      else ctx.lineTo(q.x, q.y);
    }
  }
  ctx.stroke();
}

/** Motiv: lomené čáry z jádra (mm, osa y nahoru) převedené na obrazovku. */
function paintMotif(ctx: Ctx, f: MotifFamily, area: PaintArea) {
  const { ex, ey } = frame(f.angle);
  const k = area.pxPerMm;
  const { all, shown } = ranges(area, ex, ey);
  const mm = (r: typeof all) => ({ u0: r.u0 / k, u1: r.u1 / k, v0: -r.v1 / k, v1: -r.v0 / k });
  if (motifCells(f, mm(all)) > MAX_MOTIF_CELLS) return;
  const strokes = motifStrokes(f, mm(shown));
  ctx.beginPath();
  for (const line of strokes) {
    line.forEach((p, i) => {
      const q = at(area, ex, ey, p.x * k, -p.y * k);
      if (i) ctx.lineTo(q.x, q.y);
      else ctx.moveTo(q.x, q.y);
    });
  }
  ctx.stroke();
}

/** Pás přes kratší stranu obdélníku, očka u levého / horního okraje (náhled šrafy a skladby). */
function paintBand(ctx: Ctx, f: BandFamily, area: PaintArea) {
  if (area.bands === false) return;
  const w = area.x1 - area.x0;
  const h = area.y1 - area.y0;
  const across = Math.min(w, h);
  const pts = coilCurve(f, across, 0, Math.max(w, h));
  ctx.beginPath();
  pts.forEach((p, i) => {
    const x = w <= h ? area.x0 + p.a * across : area.x0 + p.s;
    const y = w <= h ? area.y0 + p.s : area.y0 + p.a * across;
    if (i) ctx.lineTo(x, y);
    else ctx.moveTo(x, y);
  });
  ctx.stroke();
}

const PAINT: { [K in HatchFamily['kind']]: (ctx: Ctx, f: never, a: PaintArea) => void } = {
  lines: paintLines,
  marks: paintMarks,
  wave: paintWave,
  motif: paintMotif,
  band: paintBand,
};

/** Nakreslí šrafu do oříznutého kontextu (barvy a tloušťku čar nastaví volající). */
export function paintHatch(ctx: Ctx, hatch: Hatch, area: PaintArea) {
  if (hatch.solid) {
    ctx.fillStyle = ctx.strokeStyle;
    ctx.fillRect(area.x0, area.y0, area.x1 - area.x0, area.y1 - area.y0);
    return;
  }
  if (!shownRect(area)) return;
  ctx.fillStyle = ctx.strokeStyle;
  for (const f of hatch.families)
    (PAINT[f.kind] as (c: Ctx, f: HatchFamily, a: PaintArea) => void)(ctx, f, area);
}
