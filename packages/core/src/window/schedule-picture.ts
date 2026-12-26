// Obrázek okna a dveří ve výpisu (katalog okna-dveře 18, 25; pokyn uživatele 2026-12-26): schéma s členěním
// a značkou otevírání v měřítku. Obrysy i značky jsou tytéž, ze kterých se kreslí fasáda a řez (outline.ts,
// view-marks.ts), čáry dává funkce grafiky. Okno se kreslí zvenku, dveře ze strany otevírání (tam platí L / P).
import { paperDimensionLook } from '../dimension/look.ts';
import type { Drawing, Primitive, Stroke } from '../drawing/primitives.ts';
import type { Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { slides, turnsSideways, type Operation } from '../panel-grid/types.ts';
import { openingFacts } from '../opening/draw.ts';
import { NO_DIMS, type SchedulePictureSource } from '../schedule/picture.ts';
import type { SchedulePicture } from '../schedule/types.ts';
import { drawSectionDim } from '../section-dim/draw.ts';
import { sheetLook } from '../sheet/look.ts';
import { slabOpeningFacts } from '../slab-opening/draw.ts';
import type { ElementFacts } from '../style/conditions.ts';
import { drawingStyleId } from '../style/drawing-style.ts';
import { resolveGraphics } from '../style/graphics.ts';
import { PHASE_ALL } from '../view/effective.ts';
import type { GraphicView } from '../view/types.ts';
import { fillPrefix } from './fill-items.ts';
import { frameSize } from './describe.ts';
import { viewedType, viewRings } from './outline.ts';
import { fillViewOptions } from './section-proj.ts';
import type { OpeningFill, WindowType } from './types.ts';
import { viewMarks } from './view-marks.ts';

/** Kóta pod obrázkem a vedle něj: odstup první kóty a dalších (mm papíru). */
const DIM_AT = 7;
const DIM_STEP = 6;

interface Piece {
  readonly type: WindowType;
  readonly fill: OpeningFill;
  readonly width: number;
  readonly height: number;
  readonly facts: ElementFacts;
}

/** Okno nebo dveře ve stěně, nebo střešní okno. */
function pieceOf(m: Model, id: Id): Piece | null {
  const o = m.openings[id];
  const s = o ? undefined : m.slabOpenings[id];
  const fill = o?.fill ?? s?.fill;
  const type = fill && m.windowTypes[fill.typeId];
  if (!fill || !type) return null;
  if (o) return { type, fill, width: o.width, height: o.height, facts: openingFacts(m, o) };
  const p = s?.roofPlace;
  return s && p ? { type, fill, width: p.width, height: p.height, facts: slabOpeningFacts(s) } : null;
}

/** Pohled, ve kterém obrázek vzniká: styl projektu bez místních úprav, všechny stavy stejně. */
const pictureView = (m: Model): GraphicView => ({
  name: 'výpis',
  styleId: drawingStyleId(m),
  local: {},
  elementOverrides: {},
  phaseFilterId: PHASE_ALL,
  temporary: null,
  hiddenElements: [],
  layerCombinationId: null,
});

const line = (points: readonly Vec2[], closed: boolean, stroke: Stroke, role: string, id: Id): Primitive => ({
  kind: 'line',
  points,
  closed,
  stroke,
  source: { role, elementId: id },
});

/** Kóty šířky (dole) a výšky (vpravo) otvoru, rámu nebo obou. */
function pictureDims(m: Model, x: Piece, p: SchedulePicture): Primitive[] {
  const base = { ...m.display.baseGraphics, projectionPen: sheetLook(m.display).g.gridPen };
  const look = paperDimensionLook(m.display.paperSizes, base);
  const frame = frameSize({ ...x.type, width: x.width, height: x.height });
  const spare = { x: (x.width - frame.width) / 2, y: x.type.kind === 'door' ? 0 : x.type.joint };
  const rows = [
    { key: 'frame', x: spare.x, y: spare.y, w: frame.width, h: frame.height },
    { key: 'opening', x: 0, y: 0, w: x.width, h: x.height },
  ].filter((r) => p.dims === r.key || p.dims === 'both');
  return rows.flatMap((r, i) => {
    const off = (DIM_AT + i * DIM_STEP) * p.scale;
    const [down, right] = [-off, x.width + off];
    const across: [number, number] = [0, x.height];
    const along: [number, number] = [0, x.width];
    return [
      ...drawSectionDim(
        { id: `${r.key}-w`, orientation: 'horizontal' },
        [
          { x: r.x, y: down },
          { x: r.x + r.w, y: down },
        ],
        look,
        p.scale,
        [across, across],
      ),
      ...drawSectionDim(
        { id: `${r.key}-h`, orientation: 'vertical' },
        [
          { x: right, y: r.y },
          { x: right, y: r.y + r.h },
        ],
        look,
        p.scale,
        [along, along],
      ),
    ];
  });
}

function draw(m: Model, id: Id, p: SchedulePicture): Drawing | null {
  const x = pieceOf(m, id);
  if (!x) return null;
  const back = p.side === 'back';
  // Z druhé strany je všechno zrcadlově.
  const fill = { ...x.fill, mirror: x.fill.mirror !== back };
  const g = resolveGraphics(m.display, pictureView(m), x.facts);
  const pre = fillPrefix(x.type.kind);
  const { projectionPen: pen, lineColor: color, lineType } = g.effect;
  const edge: Stroke = { pen, color, lineType };
  const rings = viewRings(viewedType(x.type, fill.mirror, x.width, x.height));
  const marks = viewMarks({ ...x, fill }, { ...fillViewOptions(g, pre), outside: back }).flatMap((k) => {
    if (k.role !== 'otvírání') return [line(k.points, k.closed, edge, k.role, id)];
    // Střešní křídlo jde ven, takže od pozorovatele se otevírá při pohledu zevnitř.
    const away = x.type.roof ? k.dashed !== back : k.dashed;
    const st = g.item(away ? `${pre}.viewOpeningBack` : `${pre}.viewOpening`)?.stroke;
    return st ? [line(k.points, k.closed, st, k.role, id)] : [];
  });
  const dims = p.dims === NO_DIMS ? [] : pictureDims(m, x, p);
  return {
    scale: p.scale,
    primitives: [...rings.map((r) => line(r, true, edge, 'rám', id)), ...marks, ...dims],
  };
}

/** Co je na obrázku vidět: členění a tvar po zrcadlení a rozměr. */
function key(m: Model, id: Id): string {
  const x = pieceOf(m, id);
  if (!x) return '';
  const v = viewedType(x.type, x.fill.mirror, x.width, x.height);
  // Závěsy jen tam, kde je na kresbě vidět strana – jinak by dvě stejná pevná okna byla dva řádky.
  const seen = (k: string, val: unknown) => {
    const op = (val as { op?: Operation } | null)?.op;
    return op && !turnsSideways(op) && !slides(op) ? { ...(val as object), hinge: undefined } : val;
  };
  return JSON.stringify([x.fill.typeId, v.width, v.height, v.shape, v.grid], seen);
}

const DIMS = [
  { key: 'opening', label: 'otvor' },
  { key: 'frame', label: 'rám' },
  { key: 'both', label: 'obojí' },
];
const DEFAULTS = { on: true, scale: 50, dims: 'opening' };

/** Okna: zvenku, jak je kreslí většina výpisů. */
export const WINDOW_PICTURE: SchedulePictureSource = {
  label: 'Schéma',
  sides: [
    { key: 'back', label: 'zvenku' },
    { key: 'open', label: 'zevnitř' },
  ],
  dims: DIMS,
  defaults: { ...DEFAULTS, side: 'back' },
  key,
  draw,
};

/** Dveře: ze strany, na kterou se otevírají – jen odtud sedí levé a pravé. */
export const DOOR_PICTURE: SchedulePictureSource = {
  label: 'Schéma',
  sides: [
    { key: 'open', label: 'ze strany otevírání' },
    { key: 'back', label: 'z druhé strany' },
  ],
  dims: DIMS.map((d) => (d.key === 'frame' ? { ...d, label: 'zárubeň' } : d)),
  defaults: { ...DEFAULTS, side: 'open' },
  key,
  draw,
};
