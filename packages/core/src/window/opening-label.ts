// Popiska okna a dveří (docs/navrh-editor-popisek.md 3.1 a P3): kde u otvoru sedí a jak vyjde podle typu popisky.
// Před vnějším lícem v ose otvoru vodorovně (`window.tag`, `door.tag`; polohu posune `tagOffset`), u dveří navíc
// v ose otvoru přes tloušťku stěny podél čáry (`door.label`). Obsah jsou živé údaje z výkazu oken a dveří. Jedno
// místo pro kresbu, zásah myší, řadu kót za popiskou, dotaz pro AI i náhled v Editoru typů.
import { readableAngle } from '../dimension/layout-text.ts';
import { add, mul, norm, sub, type Vec2 } from '../geometry/index.ts';
import { composeLines, type LabelLine } from '../label/compose.ts';
import { labelValues } from '../label/fields.ts';
import { layoutLabel, type LabelLayout, type LabelText } from '../label/layout.ts';
import type { PieceOutline } from '../label/leader.ts';
import { labelTypeFor } from '../label/registry.ts';
import { paperShape } from '../label/shape.ts';
import { stack } from '../label/stack.ts';
import { spotTarget, type LabelType, type OpeningSpot } from '../label/types.ts';
import type { Model } from '../model/types.ts';
import type { Opening } from '../opening/types.ts';
import { bodyPoint, fillPlace, type FillPlace } from './place.ts';

/** Mezera mezi lícem stěny a popiskou na papíře (mm). */
const GAP = 3;
/** Text v ose dveří: vzdálenost středu řádku od čáry a šířka znaku v násobcích výšky písma. */
const AXIS = { off: 0.8, char: 0.62 } as const;

export interface OpeningLabel {
  readonly type: LabelType;
  /** Odkud typ je: vlastní kusu, nebo výchozí projektu. */
  readonly from: 'own' | 'default';
  readonly lines: readonly LabelLine[];
  /** Střed popisky na výkrese. */
  readonly at: Vec2;
  readonly layout: LabelLayout;
  readonly piece: PieceOutline;
}

/** Popiska na zkoušku (náhled v Editoru typů): jiný typ a posun od výchozího místa. */
export interface LabelTrial {
  readonly type: LabelType;
  readonly offset: Vec2;
}

/** Obrys otvoru přes stěnu a střed rámu, kam vede odkazová čára. */
function openingPiece(p: FillPlace): PieceOutline {
  const corners = [
    [0, 0],
    [p.width, 0],
    [p.width, p.thickness],
    [0, p.thickness],
  ] as const;
  return {
    outline: corners.map(([x, v]) => bodyPoint(p, x, v)),
    center: bodyPoint(p, p.width / 2, p.frameDepth + p.type.frame.depth / 2),
    toCenter: true,
  };
}

const dot = (a: Vec2, b: Vec2) => a.x * b.x + a.y * b.y;

/** Kam až popiska sahá od bodu `from` ve směru `dir` (mm výkresu). */
function labelReach(l: LabelLayout, from: Vec2, dir: Vec2): number {
  const [shape, ...rest] = l.areas;
  // Kolečko přesně, ne podle mnohoúhelníku, kterým se kreslí.
  const areas = l.radius === null || !shape ? l.areas : rest;
  const round = l.radius === null ? [] : [dot(sub(l.center, from), dir) + l.radius];
  const all = [...round, ...areas.flat().map((q) => dot(sub(q, from), dir))];
  return all.length ? Math.max(...all) : 0;
}

/** Popiska před vnějším lícem: celá aspoň GAP od líce, vodorovně. */
function beforeFace(
  p: FillPlace,
  o: { type: LabelType; lines: readonly LabelLine[]; offset: Vec2; leader: boolean | undefined },
  scale: number,
) {
  const { type, lines } = o;
  const piece = openingPiece(p);
  const face = bodyPoint(p, p.width / 2, 0);
  const inward = norm(sub(bodyPoint(p, p.width / 2, 1), face));
  const near = layoutLabel({ type, lines, at: face, piece: null }, scale);
  const start = bodyPoint(p, p.width / 2, -(labelReach(near, face, inward) + GAP * scale));
  const at = add(start, o.offset);
  return { at, piece, layout: layoutLabel({ type, lines, at, piece, leader: o.leader }, scale) };
}

/** Řádky nad (k = 1) nebo pod čarou (k = −1), nejbližší `AXIS.off` výšky písma od ní; výšky v mm na papíře. */
function besideLine(lines: readonly LabelLine[], k: 1 | -1) {
  const placed = stack(lines).lines;
  const nearest = k > 0 ? placed[placed.length - 1] : placed[0];
  if (!nearest) return [];
  const shift = k * AXIS.off * nearest.height - nearest.y;
  return placed.map((l) => ({ line: l.line, height: l.height, y: l.y + shift }));
}

/** Obdélník kolem řádků podél čáry; `corner` = bod z délky po čáře a výšky nad ní (mm na papíře). */
function rowsArea(
  rows: readonly { readonly y: number; readonly height: number }[],
  long: number,
  corner: (u: number, v: number) => Vec2,
): Vec2[] {
  const ys = [0, ...rows.flatMap((r) => [r.y - r.height / 2, r.y + r.height / 2])];
  const [low, high] = [Math.min(...ys), Math.max(...ys)];
  return [corner(-long / 2, low), corner(long / 2, low), corner(long / 2, high), corner(-long / 2, high)];
}

/** Text na čáře v ose dveří: čára z vnějšku přes tloušťku stěny na stranu otvírání, řádky nad ní a pod ní. */
function axisShelf(p: FillPlace, type: LabelType, lines: readonly LabelLine[], scale: number) {
  const x = p.width / 2;
  const after = type.lineAfter ?? 1;
  const rows = [
    ...besideLine(
      lines.filter((l) => l.row < after),
      1,
    ),
    ...besideLine(
      lines.filter((l) => l.row >= after),
      -1,
    ),
  ];
  const long = Math.max(0, ...rows.map((r) => r.line.text.length * AXIS.char * r.height)) * scale;
  const gap = GAP * scale;
  const [a, b] = [bodyPoint(p, x, -gap), bodyPoint(p, x, p.thickness + long + 2 * gap)];
  const at = bodyPoint(p, x, p.thickness + gap + long / 2);
  const angle = readableAngle(norm(sub(b, a)));
  const [along, up] = [
    { x: Math.cos(angle), y: Math.sin(angle) },
    { x: -Math.sin(angle), y: Math.cos(angle) },
  ];
  const texts = rows.map((r): LabelText => ({
    at: add(at, mul(up, r.y * scale)),
    text: r.line.text,
    align: 'center',
    height: r.height,
    bold: r.line.bold,
    angle,
    row: r.line.row,
  }));
  const layout: LabelLayout = {
    center: at,
    radius: null,
    outline: null,
    rules: [[a, b]],
    texts,
    areas: [rowsArea(rows, long, (u, v) => add(at, add(mul(along, u), mul(up, v * scale))))],
    outside: true,
    leader: null,
  };
  return { at, layout };
}

/** Popiska v ose dveří; jiný tvar než text na čáře stojí za stěnou natočený stejně, čáru nemá. */
function inAxis(p: FillPlace, type: LabelType, lines: readonly LabelLine[], scale: number) {
  const piece = openingPiece(p);
  if (type.shape.kind === 'shelf') return { piece, ...axisShelf(p, type, lines, scale) };
  const x = p.width / 2;
  const half = Math.max(
    0,
    ...paperShape(type, lines)
      .areas.flat()
      .map((q) => Math.abs(q.x)),
  );
  const at = bodyPoint(p, x, p.thickness + (GAP + half) * scale);
  const angle = readableAngle(norm(sub(at, bodyPoint(p, x, 0))));
  return { piece, at, layout: layoutLabel({ type, lines, at, piece, leader: false, angle }, scale) };
}

/** Popiska okna nebo dveří na místě `spot` v měřítku výkresu; null = otvor ji nemá (prázdný, jiný druh). */
export function openingLabel(
  m: Model,
  o: Opening,
  spot: OpeningSpot,
  scale: number,
  trial?: LabelTrial,
): OpeningLabel | null {
  const p = fillPlace(m, o);
  const values = p && labelValues(m, spotTarget(spot), o.id);
  if (!p || !values) return null;
  const { type, from } = trial
    ? { type: trial.type, from: 'own' as const }
    : labelTypeFor(m.display, spot, p.fill.labelTypes?.[spot]);
  const lines = composeLines(type, values);
  if (spot === 'door.label') return { type, from, lines, ...inAxis(p, type, lines, scale) };
  const offset = trial?.offset ?? p.fill.tagOffset ?? { x: 0, y: 0 };
  const leader = trial ? undefined : p.fill.tagLeader;
  return { type, from, lines, ...beforeFace(p, { type, lines, offset, leader }, scale) };
}

/** Obrys otvoru pro náhled typu; null = otvor bez výplně. */
export function openingPieceOf(m: Model, o: Opening): PieceOutline | null {
  const p = fillPlace(m, o);
  return p && openingPiece(p);
}

/** Místo kolečka před lícem podle druhu výplně. */
export const tagSpot = (kind: 'window' | 'door'): OpeningSpot =>
  kind === 'door' ? 'door.tag' : 'window.tag';
