// Obrázky popisek v okně editoru: malý obrázek typu do seznamu a náhled na skutečném kusu – půdorys z jádra
// (šedě) a nad ním popiska stejnou cestou jako na výkrese. Do modelu se nic nezapisuje.
import {
  drawingToSvg,
  drawView,
  labelSubject,
  roomGeometry,
  sampleLabel,
  SAMPLE_SUBJECT,
  type Id,
  type LabelSubject,
  type LabelType,
  type Model,
  type Primitive,
  type Vec2,
} from '@bim-light/core';
import type { PreviewMode } from './state.ts';

/** 1 mm na papíře = 96 / 25,4 px při 100 %. */
export const PX_PER_MM = 96 / 25.4;
type View = Model['views'][string];

export interface Box {
  readonly min: Vec2;
  readonly max: Vec2;
}

const boxOf = (pts: readonly Vec2[]): Box => ({
  min: { x: Math.min(...pts.map((p) => p.x)), y: Math.min(...pts.map((p) => p.y)) },
  max: { x: Math.max(...pts.map((p) => p.x)), y: Math.max(...pts.map((p) => p.y)) },
});
const middle = (b: Box): Vec2 => ({ x: (b.min.x + b.max.x) / 2, y: (b.min.y + b.max.y) / 2 });

/** Vlastní kresba na průhledném podkladu; `z` = px na 1 mm papíru. */
const svgOf = (
  m: Model,
  scale: number,
  primitives: readonly Primitive[],
  box: Box,
  widthPx: number,
  z: number,
) =>
  drawingToSvg(
    { scale, primitives: [...primitives] },
    { pens: m.display.penTable, box, widthPx, background: 'none', lineBoost: z / PX_PER_MM },
  ).svg;

const THUMB = { width: 60, height: 36, pad: 4, z: 2.5 } as const;
/** Kus vlevo dole od textu na čáře, ať je na obrázku vidět odkazová čára (maketa: Text s čarou). */
const CORNER: LabelSubject = {
  ...SAMPLE_SUBJECT,
  piece: { center: { x: 0, y: 0 }, outline: [0, 1, 2].map((i) => ({ x: i % 2, y: i > 1 ? 1 : 0 })) },
};
const thumbs = new WeakMap<LabelType, string>();

/** Malý obrázek typu (vzorový kus A01 1800 × 600). */
export function labelThumb(m: Model, type: LabelType): string {
  const have = thumbs.get(type);
  if (have !== undefined) return have;
  const view = Object.values(m.views)[0];
  if (!view) return '';
  const shelf = type.shape.kind === 'shelf' && type.leader.show === 'auto';
  const subject = shelf ? CORNER : SAMPLE_SUBJECT;
  const offset = shelf ? { x: 11, y: 6 } : { x: 0, y: 0 };
  const { layout, primitives } = sampleLabel(m, view, { type, subject, offset, scale: 1 });
  const b = boxOf([...layout.areas.flat(), ...(layout.leader?.points ?? [])]);
  const c = middle(b);
  const z = Math.min(
    THUMB.z,
    (THUMB.width - 2 * THUMB.pad) / (b.max.x - b.min.x),
    (THUMB.height - 2 * THUMB.pad) / (b.max.y - b.min.y),
  );
  const half = { x: THUMB.width / z / 2, y: THUMB.height / z / 2 };
  const box = { min: { x: c.x - half.x, y: c.y - half.y }, max: { x: c.x + half.x, y: c.y + half.y } };
  const svg = svgOf(m, 1, primitives, box, THUMB.width, z);
  thumbs.set(type, svg);
  return svg;
}

export interface Frame {
  readonly box: Box;
  readonly width: number;
  readonly height: number;
  /** px na 1 mm papíru. */
  readonly z: number;
}

/** Střed místnosti, posunutý tak, aby kus s popiskou `all` zůstal v papíru (půlky `half`). */
function towards(all: Box, room: Box, half: Vec2): Vec2 {
  const c = middle(room);
  const near = (v: number, min: number, max: number, h: number) =>
    max - min >= 2 * h ? (min + max) / 2 : Math.max(max - h, Math.min(v, min + h));
  return {
    x: near(c.x, all.min.x, all.max.x, half.x * 0.9),
    y: near(c.y, all.min.y, all.max.y, half.y * 0.8),
  };
}

/** Zvětšení podle šířky papíru (maketa: 465 px = 11 px na mm); větší kus se zmenší, aby se vešel celý. */
const WIDTH_MM = 43;
export function previewFrame(
  subject: LabelSubject,
  label: readonly Vec2[],
  paper: { width: number; height: number },
  o: { mode: PreviewMode; scale: number; room?: readonly Vec2[] | null },
): Frame {
  const { width, height } = paper;
  const piece = boxOf(subject.piece.outline);
  const all = boxOf([...subject.piece.outline, ...label]);
  const fit = Math.min(
    (width - 24) / ((piece.max.x - piece.min.x) / o.scale),
    (height - 80) / ((piece.max.y - piece.min.y) / o.scale),
  );
  const z = o.mode === 'real' ? PX_PER_MM : Math.max(PX_PER_MM, Math.min(width / WIDTH_MM, fit));
  const half = { x: (width / z / 2) * o.scale, y: (height / z / 2) * o.scale };
  const c = o.mode === 'real' && o.room?.length ? towards(all, boxOf(o.room), half) : middle(all);
  const box = { min: { x: c.x - half.x, y: c.y - half.y }, max: { x: c.x + half.x, y: c.y + half.y } };
  return { box, width, height, z };
}

/** Bod výkresu → px náhledu. */
export const toPaper = (f: Frame, p: Vec2): Vec2 => ({
  x: ((p.x - f.box.min.x) / (f.box.max.x - f.box.min.x)) * f.width,
  y: ((f.box.max.y - p.y) / (f.box.max.y - f.box.min.y)) * f.height,
});

const pointsOf = (p: Primitive): readonly Vec2[] =>
  p.kind === 'line' ? p.points : p.kind === 'text' ? [p.at] : p.polygon;

/** Zasahuje kresba do výřezu? (velký půdorys nemá do náhledu jít celý) */
function near(p: Primitive, b: Box): boolean {
  const pts = pointsOf(p);
  if (!pts.length) return false;
  const q = boxOf(pts);
  return q.max.x >= b.min.x && q.min.x <= b.max.x && q.max.y >= b.min.y && q.min.y <= b.max.y;
}

/** Ve zvětšení jen prvky; ve skutečné velikosti i ostatní anotace, bez popisky tohoto kusu. */
function context(m: Model, view: View, mode: PreviewMode, elementId: Id | null): Model {
  if (mode === 'zoom') return { ...m, drafts: {}, dimensions: {}, planLevelDims: {}, wallTags: {} };
  const rest = Object.entries(m.drafts).filter(
    ([, d]) =>
      !(
        d.owner.kind === 'storey' &&
        d.owner.storeyId === view.storeyId &&
        d.shape.kind === 'label' &&
        d.shape.link?.elementId === elementId
      ),
  );
  return { ...m, drafts: Object.fromEntries(rest) };
}

/** Co kresbu okolí mění: ve zvětšení ne typy popisek ani anotace (úprava typu půdorys nepřekresluje). */
function depsOf(m: Model, view: View, mode: PreviewMode, elementId: Id | null): unknown[] {
  if (mode === 'real') return [m, view, elementId];
  const { drafts: _d, dimensions: _k, planLevelDims: _l, wallTags: _t, display, ...rest } = m;
  const { labelTypes: _lt, labelDefaults: _ld, ...look } = display;
  return [view, ...Object.values(rest), ...Object.values(look)];
}

let kept: { mode: PreviewMode; deps: unknown[]; drawing: ReturnType<typeof drawView> } | null = null;

/** Půdorys kolem kusu jako SVG (kreslí ho jádro); kresba se drží, dokud se nezmění její podklady. */
export function planSvg(m: Model, view: View, mode: PreviewMode, elementId: Id | null, f: Frame): string {
  if (!elementId) return sampleSvg(m, view.scale, f);
  const deps = depsOf(m, view, mode, elementId);
  const same =
    kept?.mode === mode && kept.deps.length === deps.length && kept.deps.every((x, i) => x === deps[i]);
  if (!same || !kept) kept = { mode, deps, drawing: drawView(context(m, view, mode, elementId), view.id) };
  const primitives = kept.drawing.primitives.filter((p) => near(p, f.box));
  const o = { pens: m.display.penTable, box: f.box, widthPx: f.width, lineBoost: 1 };
  return drawingToSvg({ ...kept.drawing, primitives }, o).svg;
}

/** Vzorový kus: jen obrys. */
function sampleSvg(m: Model, scale: number, f: Frame): string {
  const line: Primitive = {
    kind: 'line',
    points: [...SAMPLE_SUBJECT.piece.outline],
    closed: true,
    stroke: { pen: 2, color: 'currentColor', lineType: 'solid' },
    source: { role: 'vzorový kus' },
  };
  return svgOf(m, scale, [line], f.box, f.width, PX_PER_MM);
}

export const labelSvg = (m: Model, scale: number, primitives: readonly Primitive[], f: Frame): string =>
  svgOf(m, scale, primitives, f.box, f.width, f.z);

/** Obrys místnosti, ve které kus stojí (skutečná velikost ukáže celou místnost, když se vejde). */
export const roomOf = (m: Model, roomId: Id | null | undefined): readonly Vec2[] | null => {
  const room = roomId ? m.rooms[roomId] : undefined;
  return room ? roomGeometry(m, room).outline : null;
};

export const subjectOf = (m: Model, id: Id | null): LabelSubject =>
  (id ? labelSubject(m, id) : null) ?? SAMPLE_SUBJECT;
