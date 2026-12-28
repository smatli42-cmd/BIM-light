// Obrázky popisek v okně editoru: malý obrázek typu do seznamu a náhled na skutečném kusu – půdorys z jádra
// (šedě) a nad ním popiska stejnou cestou jako na výkrese. Do modelu se nic nezapisuje.
import {
  drawingToSvg,
  drawView,
  fixtureLabelSubject,
  footingLabelSubject,
  roomGeometry,
  openingLabelSample,
  openingLabelSubject,
  sampleLabel,
  SAMPLE_SUBJECT,
  wallLabelSample,
  wallLabelSubject,
  withoutOpeningLabels,
  homeSpot,
  type Id,
  type LabelSample,
  type LabelSpot,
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

interface ThumbSize {
  readonly width: number;
  readonly height: number;
  readonly pad: number;
  readonly z: number;
}
const THUMB: ThumbSize = { width: 60, height: 36, pad: 4, z: 2.5 };
/** Čtvercová miniatura do seznamu Editoru typů. */
export const SQUARE_THUMB: ThumbSize = { width: 34, height: 34, pad: 2, z: 2.7 };
/** Kus vlevo dole od textu na čáře, ať je na obrázku vidět odkazová čára (maketa: Text s čarou). */
const CORNER: LabelSubject = {
  ...SAMPLE_SUBJECT,
  piece: { center: { x: 0, y: 0 }, outline: [0, 1, 2].map((i) => ({ x: i % 2, y: i > 1 ? 1 : 0 })) },
};
/** Obrázek podle typu; u dveří záleží i na místě, kde typ stojí. */
const thumbs = new WeakMap<
  LabelType,
  { readonly spot: LabelSpot; readonly size: ThumbSize; readonly svg: string }
>();

/** Popiska do malého obrázku: na vzorovém kusu, v ose dveří natočená podél nich (maketa 9). */
function thumbSample(m: Model, view: View, type: LabelType): { sample: LabelSample; scale: number } {
  const { target } = type;
  if (target === 'door' && homeSpot(m.display, type) === 'door.label') {
    const subject = openingLabelSubject(m, 'door', null);
    const o = { type, spot: 'door.label', subject, scale: view.scale } as const;
    return { sample: openingLabelSample(m, view, o), scale: view.scale };
  }
  if (target === 'wall') {
    const o = { type, subject: wallLabelSubject(m, null), scale: view.scale };
    return { sample: wallLabelSample(m, view, o), scale: view.scale };
  }
  const shelf = type.shape.kind === 'shelf' && type.leader.show === 'auto';
  const on = shelf ? CORNER : SAMPLE_SUBJECT;
  const values =
    target === 'furniture'
      ? on.values
      : target === 'footing'
        ? footingLabelSubject(m, null, 'footing').values
        : target === 'fixture'
          ? fixtureLabelSubject(m, null).values
          : openingLabelSubject(m, target, null).values;
  const offset = shelf ? { x: 11, y: 6 } : { x: 0, y: 0 };
  return { sample: sampleLabel(m, view, { type, subject: { ...on, values }, offset, scale: 1 }), scale: 1 };
}

/** Malý obrázek typu na vzorovém kusu (A01 1800 × 600, O01, D01, S1). */
export function labelThumb(m: Model, type: LabelType, size = THUMB): string {
  const have = thumbs.get(type);
  const spot = homeSpot(m.display, type);
  if (have?.spot === spot && have.size === size) return have.svg;
  const view = Object.values(m.views)[0];
  if (!view) return '';
  const { sample, scale } = thumbSample(m, view, type);
  const { layout, primitives } = sample;
  const b = boxOf([...layout.areas.flat(), ...(layout.leader?.points ?? [])]);
  const c = middle(b);
  const z = Math.min(
    size.z,
    ((size.width - 2 * size.pad) * scale) / (b.max.x - b.min.x),
    ((size.height - 2 * size.pad) * scale) / (b.max.y - b.min.y),
  );
  const half = { x: ((size.width / z) * scale) / 2, y: ((size.height / z) * scale) / 2 };
  const box = { min: { x: c.x - half.x, y: c.y - half.y }, max: { x: c.x + half.x, y: c.y + half.y } };
  const svg = svgOf(m, scale, primitives, box, size.width, z);
  thumbs.set(type, { spot, size, svg });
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
  /** `whole` = zvětšení i podle popisky (stojí mimo kus). */
  o: { mode: PreviewMode; scale: number; room?: readonly Vec2[] | null; whole?: boolean },
): Frame {
  const { width, height } = paper;
  const all = boxOf([...subject.piece.outline, ...label]);
  const piece = o.whole ? all : boxOf(subject.piece.outline);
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
function context(m: Model, o: Around): Model {
  const { view, mode, elementId, tagId } = o;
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
  const { [tagId ?? '']: _own, ...wallTags } = m.wallTags;
  return { ...m, drafts: Object.fromEntries(rest), wallTags };
}

/** Co kresbu okolí mění: ve zvětšení ne typy popisek ani anotace (úprava typu půdorys nepřekresluje). */
function depsOf(m: Model, o: Around): unknown[] {
  const { view, mode, elementId } = o;
  if (mode === 'real') return [m, view, elementId];
  const { drafts: _d, dimensions: _k, planLevelDims: _l, wallTags: _t, display, ...rest } = m;
  const { labelTypes: _lt, labelDefaults: _ld, ...look } = display;
  return [view, ...Object.values(rest), ...Object.values(look)];
}

/** Okolí náhledu: projekt a pohled, kus z projektu a otvor, u kterého se popiska zkouší. */
export interface Around {
  readonly model: Model;
  readonly view: View;
  readonly mode: PreviewMode;
  readonly elementId: Id | null;
  readonly openingId: Id | null;
  /** Značka stěny, kterou nahradí popiska na zkoušku. */
  readonly tagId: Id | null;
}

let kept: { mode: PreviewMode; deps: unknown[]; drawing: ReturnType<typeof drawView> } | null = null;

/** Půdorys kolem kusu jako SVG (kreslí ho jádro); kresba se drží, dokud se nezmění její podklady. */
export function planSvg(o: Around, f: Frame): string {
  const { model: m, view, mode, elementId, openingId, tagId } = o;
  if (!elementId && !openingId && !tagId) return sampleSvg(m, view.scale, f);
  const deps = depsOf(m, o);
  const same =
    kept?.mode === mode && kept.deps.length === deps.length && kept.deps.every((x, i) => x === deps[i]);
  if (!same || !kept) {
    const drawing = drawView(context(m, o), view.id);
    // Popisky oken a dveří kreslí otvor sám: ve zvětšení žádné, ve skutečné velikosti bez této.
    const off = mode === 'zoom' ? undefined : openingId;
    const primitives = off === null ? drawing.primitives : withoutOpeningLabels(m, drawing.primitives, off);
    kept = { mode, deps, drawing: { ...drawing, primitives } };
  }
  const primitives = kept.drawing.primitives.filter((p) => near(p, f.box));
  const look = { pens: m.display.penTable, box: f.box, widthPx: f.width, lineBoost: 1 };
  return drawingToSvg({ ...kept.drawing, primitives }, look).svg;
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
