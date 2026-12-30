// Vzhled povrchu pro náhledy Editoru typů (docs/maketa-editor-typu-ostatni.md 2.8 a 2.9): barva, spára a šrafa ve
// skutečné velikosti. Dílce a čáry počítá jádro (spárořez a povrchová šrafa jako ve výkresu), tady jen převod na px.
import {
  appearanceHatch,
  coveringAppearance,
  coveringColor,
  coveringTile,
  layoutTile,
  LINES_TO_BLACK,
  mixColor,
  moduleTile,
  patternSegments,
  tileLayout,
  type Appearance,
  type CoveringType,
  type Hatch,
  type Model,
  type TileFormat,
  type TilePiece,
} from '@bim-light/core';
import { f1, path } from '../field-picture/drawing.ts';
import type { P2 } from '../field-picture/solids.ts';
import type { Mapper } from '../window-picture/base.ts';
import { esc } from '../kit/svg-html.ts';

export interface SurfaceLook {
  readonly color: string;
  /** Barva spáry a čar šrafy. */
  readonly line: string;
  /** Dílec tak, jak se klade (kazeta bez profilu); null = bez dílců. */
  readonly tile: TileFormat | null;
  /** Čárová šrafa ve velikosti povrchu; null = dílce nebo jen barva. */
  readonly hatch: Hatch | null;
  readonly angle: number;
  /** Kazetový podhled: šířka a výška je rastr os profilů, spára šířka profilu. */
  readonly grid: boolean;
}

/** Šrafa, kterou mají kazety z knihovny (kovové fasádní kazety ji mají také, ty jsou v kategorii Kov). */
const GRID_HATCH = 'hatch.kazety-1000';

/** Je povrch kazetový podhled? Podle typu podhledu, který ho používá, jinak podle vzoru z knihovny nebo nového. */
export const isGridLook = (m: Model, a: Appearance): boolean =>
  (a.hatchId === GRID_HATCH &&
    (a.category === 'materialy' ||
      (a.category === 'vlastni' && !Object.values(m.materials).some((x) => x.appearanceId === a.id)))) ||
  Object.values(m.coveringTypes).some((t) => t.kind === 'ceiling' && coveringAppearance(m, t)?.id === a.id);

const darker = (color: string) => mixColor(color, 0, LINES_TO_BLACK);

export function appearanceLook(m: Model, a: Appearance): SurfaceLook {
  const hatch = appearanceHatch(m.display, a);
  const line = a.lineColor ?? darker(a.color);
  const grid = isGridLook(m, a);
  const mod = hatch?.module;
  if (!mod) return { color: a.color, line, tile: null, hatch, angle: a.angle, grid: false };
  const t = moduleTile(mod, a.angle);
  const tile = grid
    ? { ...t, width: Math.max(1, t.width - t.joint), height: Math.max(1, t.height - t.joint) }
    : t;
  return { color: a.color, line, tile, hatch: null, angle: a.angle, grid };
}

/** Vzhled typu úpravy: povrch typu (nebo materiálu) a zarovnání z typu; bez obojího bílá plocha. */
export function coveringLook(m: Model, t: CoveringType): SurfaceLook {
  const a = coveringAppearance(m, t);
  const color = coveringColor(m, t) ?? '#ffffff';
  const base = a
    ? appearanceLook(m, a)
    : { color, line: darker(color), tile: null, hatch: null, angle: 0, grid: false };
  // Druh bez spárořezu (malba, podlahovina) kreslí povrch jako šrafu; zarovnání se ho netýká.
  if (!coveringTile(m, t)) return base;
  return { ...base, tile: layoutTile(m, t), grid: t.kind === 'ceiling' };
}

/** Míry dílce tak, jak se zadávají: u kazet rastr os profilů. */
export const shownSize = (l: SurfaceLook): { w: number; h: number } | null =>
  l.tile && {
    w: l.tile.width + (l.grid ? l.tile.joint : 0),
    h: l.tile.height + (l.grid ? l.tile.joint : 0),
  };

/** Barva vynásobená světlem stěny nebo odstínem dílce. */
export function shaded(color: string, k: number): string {
  const n = Number.parseInt(color.slice(1), 16);
  const c = [n >> 16, (n >> 8) & 255, n & 255].map((v) => Math.min(255, Math.max(0, Math.round(v * k))));
  return `rgb(${c.join(' ')})`;
}

/** Obdélník plochy v mm (u, v). */
export interface Patch {
  readonly u0: number;
  readonly v0: number;
  readonly u1: number;
  readonly v1: number;
}

export const patch = (w: number, h: number): Patch => ({ u0: 0, v0: 0, u1: w, v1: h });

const outline = (p: Patch) => [
  { x: p.u0, y: p.v0 },
  { x: p.u1, y: p.v0 },
  { x: p.u1, y: p.v1 },
  { x: p.u0, y: p.v1 },
];
export const polysOf = (p: Patch) => [{ outer: outline(p), holes: [] }];
export const layoutOf = (l: SurfaceLook, p: Patch) =>
  l.tile && tileLayout(polysOf(p), l.tile, { x: 0, y: 0 });

/** Víc dílců se kreslí jen spárami. */
const MAX_PIECES = 2500;
/** Dílce se od sebe jemně liší; u vazby (cihly, prkna) výrazněji. */
const TONES = [1, 0.985, 1.01, 0.975, 0.995];
const toneOf = (p: TilePiece) => Math.abs(p.col * 2 + p.row * 3 + p.col * p.row) % TONES.length;
/** Nejtenčí viditelná spára (px). */
const MIN_JOINT = 0.8;

const ringsOf = (p: TilePiece, at: Mapper) =>
  p.polygons
    .flatMap((q) => [q.outer, ...q.holes])
    .map((r) => `${path(r.map((v): P2 => at(v.x, v.y)))}Z`)
    .join('');

const fill = (color: string, d: string, stroke = '') =>
  `<path style="fill:${esc(color)};stroke:${esc(stroke || 'none')}${stroke ? `;stroke-width:${MIN_JOINT}` : ''}" d="${d}"/>`;

const lines = (color: string, w: number, segs: readonly { a: Point; b: Point }[], at: Mapper) =>
  segs.length
    ? `<path style="fill:none;stroke:${esc(color)};stroke-width:${f1(w)}" d="${segs
        .map((s) => path([at(s.a.x, s.a.y), at(s.b.x, s.b.y)]))
        .join('')}"/>`
    : '';
interface Point {
  readonly x: number;
  readonly y: number;
}

/** Plocha ve skutečných barvách; `light` = světlo stěny ve 3D. */
export function skin(l: SurfaceLook, p: Patch, at: Mapper, light = 1): string {
  const edge = `${path(outline(p).map((q): P2 => at(q.x, q.y)))}Z`;
  const [a, b] = [at(p.u0, p.v0), at(p.u0, p.v0 + 1000)];
  const px = Math.hypot(b[0] - a[0], b[1] - a[1]) / 1000;
  const line = shaded(l.line, light);
  if (l.hatch) {
    const place = { origin: { x: p.u0, y: p.v0 }, angle: l.angle };
    return (
      fill(shaded(l.color, light), edge) + lines(line, 1, patternSegments(polysOf(p), l.hatch, place), at)
    );
  }
  const layout = layoutOf(l, p);
  if (!l.tile || !layout) return fill(shaded(l.color, light), edge);
  const joint = l.tile.joint * px;
  const cell = (l.tile.width + l.tile.joint) * (l.tile.height + l.tile.joint);
  if (((p.u1 - p.u0) * (p.v1 - p.v0)) / cell > MAX_PIECES)
    return fill(shaded(l.color, light), edge) + lines(line, Math.max(MIN_JOINT, joint), layout.joints, at);
  const spread = (l.tile.bond ?? 'stack') === 'stack' ? 1 : 5;
  const tones = TONES.map(() => '');
  for (const piece of layout.pieces) tones[toneOf(piece)] += ringsOf(piece, at);
  return (
    fill(line, edge) +
    tones
      .map((d, i) => {
        const k = light * (1 + ((TONES[i] ?? 1) - 1) * spread);
        return d && fill(shaded(l.color, k), d, joint < MIN_JOINT ? line : '');
      })
      .join('')
  );
}
