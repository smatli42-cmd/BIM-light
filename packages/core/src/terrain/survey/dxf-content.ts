// Výkres DXF od geodeta → body, texty a čáry (navrh-teren 3.2). Čte ho stávající čtečka `dxf/`; tady se jen pozná,
// co je bod: POINT, opakovaný blok, křížek ze dvou čar nebo malý kroužek. Souřadnice zůstávají jako ve výkresu, v m.
import { pathPoints, segmentsPoints, shapeSegments } from '../../drafting/path.ts';
import type { DraftShape } from '../../drafting/types.ts';
import { pushAll, type Vec2 } from '../../geometry/index.ts';
import { applyTo, compose, factorOf, FLIP, IDENTITY, mapAffine, rotate, scale, translate, type Affine } from '../../dxf/affine.ts'; // prettier-ignore
import { entityShapes, isFlipped } from '../../dxf/entities.ts';
import { keyOf, readDxfFile } from '../../dxf/read.ts';
import { DxfError, type DxfFile, type Rec } from '../../dxf/types.ts';
import { need, numOf, pointOf, strOf } from '../../dxf/values.ts';
import { median } from './coords.ts';
import { heightLookup, type HeightLookup } from './dxf-heights.ts';

export type MarkKind = 'point' | 'block' | 'cross' | 'circle';
export type TextKind = 'dec' | 'decOther' | 'int' | 'frac' | 'text';
export type RowKind = MarkKind | TextKind | 'lines' | 'dims';

export interface Mark extends Vec2 {
  readonly z: number;
  /** Vložení bloku s atributy; jeho texty mají stejné číslo. */
  readonly insert?: number;
  readonly row: string;
}
export interface DrawText extends Vec2 {
  /** Vložný bod je uprostřed výšky písma; vodorovně podle zarovnání. */
  readonly align: 'left' | 'center' | 'right';
  readonly text: string;
  /** Výška písma (m) a natočení (°). */
  readonly h: number;
  readonly deg: number;
  readonly row: string;
  readonly attribute: boolean;
  readonly insert?: number;
}
export interface DrawLine {
  readonly points: readonly Vec2[];
  /** Skutečné výšky vrcholů (m), když je výkres má; vrchol bez výšky null. */
  readonly zs?: readonly (number | null)[];
  readonly row: string;
}
/** Obsah jednoho druhu v jedné hladině; klíč „hladina|druh“. */
export interface ContentRow {
  readonly key: string;
  readonly layer: string;
  readonly kind: RowKind;
  readonly count: number;
  /** První text, u bloku jeho jméno. */
  readonly sample?: string;
}
export interface DrawingContent {
  readonly marks: readonly Mark[];
  readonly texts: readonly DrawText[];
  readonly lines: readonly DrawLine[];
  readonly rows: readonly ContentRow[];
  readonly unit: number;
}

/** Nejvíc položek výkresu: víc by prohlížeč neukreslil. */
const LIMIT = 400_000;
/** Největší křížek nebo kroužek bodu (m). */
const SMALL = 3;

interface RawText extends Omit<DrawText, 'row'> {
  readonly layer: string;
}
interface Raw {
  readonly marks: {
    x: number;
    y: number;
    z: number;
    layer: string;
    kind: MarkKind;
    name?: string;
    insert?: number;
  }[];
  readonly texts: RawText[];
  readonly shapes: { shape: DraftShape; layer: string; z?: HeightLookup }[];
  readonly dims: Map<string, number>;
}

const degOf = (r: Rec): number =>
  r.type === 'MTEXT' && strOf(r, 11) !== undefined
    ? (Math.atan2(need(r, 21), need(r, 11)) * 180) / Math.PI
    : numOf(r, 50, 0);

class Reader {
  readonly raw: Raw = { marks: [], texts: [], shapes: [], dims: new Map() };
  private readonly used = new Map<string, number>();
  private count = 0;
  private inserts = 0;

  constructor(private readonly file: DxfFile) {
    for (const r of file.entities)
      if (r.type === 'INSERT') {
        const name = keyOf(strOf(r, 2) ?? '');
        this.used.set(name, (this.used.get(name) ?? 0) + 1);
      }
  }

  walk(list: readonly Rec[], m: Affine, layer0: string | null, depth: number) {
    for (const r of list) {
      if (++this.count > LIMIT) throw new DxfError('Výkres má moc čar. Ulož do DXF jen hladiny zaměření.');
      const own = (strOf(r, 8) ?? '0').trim();
      const layer = own === '0' && layer0 !== null ? layer0 : own;
      if (this.file.layers.get(keyOf(layer))?.hidden) continue;
      try {
        this.one(r, m, layer, depth);
      } catch {
        // Poškozená entita: ostatní se přečtou.
      }
    }
  }

  private one(r: Rec, m: Affine, layer: string, depth: number) {
    if (r.type === 'POINT') this.mark(m, pointOf(r, 10), numOf(r, 30, 0), layer, 'point');
    else if (r.type === 'INSERT') this.insert(r, m, layer, depth);
    else if (r.type === 'DIMENSION') this.raw.dims.set(layer, (this.raw.dims.get(layer) ?? 0) + 1);
    else if (r.type !== 'ATTDEF' && r.type !== 'HATCH') this.shapes(r, m, layer);
  }

  private mark(
    m: Affine,
    p: Vec2,
    z: number,
    layer: string,
    kind: MarkKind,
    more: { name?: string; insert?: number } = {},
  ) {
    this.raw.marks.push({ ...applyTo(m, p), z, layer, kind, ...more }); // prettier-ignore
  }

  private shapes(r: Rec, m: Affine, layer: string, insert?: number) {
    const z = heightLookup(r, m);
    const turn = (Math.atan2(m.b, m.a) * 180) / Math.PI;
    for (const s of entityShapes(r) ?? []) {
      if (s.kind !== 'text') this.raw.shapes.push({ shape: mapAffine(s, m), layer, ...(z && { z }) });
      else
        this.raw.texts.push({
          ...applyTo(m, s.at),
          align: s.align ?? 'left',
          text: s.text.trim(),
          h: s.height * factorOf(m),
          deg: degOf(r) + turn,
          layer,
          attribute: r.type === 'ATTRIB',
          ...(insert !== undefined && { insert }),
        });
    }
  }

  private insert(r: Rec, m: Affine, layer: string, depth: number) {
    const name = keyOf(strOf(r, 2) ?? '');
    const block = this.file.blocks.get(name);
    const attribs = r.children.filter((a) => a.type === 'ATTRIB' && strOf(a, 1)?.trim());
    const flip = isFlipped(r) ? FLIP : IDENTITY;
    const at = applyTo(flip, pointOf(r, 10));
    const own = attribs.length ? ++this.inserts : undefined;
    for (const a of attribs) this.shapes(a, m, (strOf(a, 8) ?? layer).trim(), own);
    if (attribs.length || (this.used.get(name) ?? 0) >= 3)
      this.mark(m, at, numOf(r, 30, 0), layer, 'block', { name, ...(own && { insert: own }) });
    else if (block && depth < 5) {
      const put = [translate(at.x, at.y), flip, rotate(numOf(r, 50, 0)), scale(numOf(r, 41, 1), numOf(r, 42, 1)), translate(-block.base.x, -block.base.y)]; // prettier-ignore
      this.walk(block.records, put.reduce(compose, m), layer, depth + 1);
    }
  }
}

/** Metry na jednotku výkresu: podle velikosti souřadnic S-JTSK, jinak podle hlavičky. */
function unitOf(raw: Raw, insunits: number): number {
  const at: Vec2[] = [...raw.marks, ...raw.texts];
  if (!at.length)
    for (const s of raw.shapes) if (s.shape.kind === 'polyline') pushAll(at, pathPoints(s.shape.path));
  const big = median(at.map((p) => Math.max(Math.abs(p.x), Math.abs(p.y))));
  for (const unit of [1, 0.001, 0.01]) if (big * unit > 900_000 && big * unit < 1_300_000) return unit;
  return insunits === 4 ? 0.001 : insunits === 5 ? 0.01 : 1;
}

const near = (p: Vec2) => `${Math.round(p.x * 100)} ${Math.round(p.y * 100)}`;

/** Křížky ze dvou stejně dlouhých čar přes sebe a malé opakované kroužky se stanou body; zbytek jsou čáry. */
function symbols(shapes: Raw['shapes'], unit: number) {
  const marks: Raw['marks'] = [];
  const rest: Raw['shapes'] = [];
  const cross = new Map<string, { a: Vec2; b: Vec2; item: Raw['shapes'][number] }>();
  const radii = new Map<string, number>();
  const ring = (s: Raw['shapes'][number]) =>
    s.shape.kind === 'circle' ? `${s.layer} ${Math.round(s.shape.radius * unit * 1000)}` : '';
  for (const s of shapes) if (s.shape.kind === 'circle') radii.set(ring(s), (radii.get(ring(s)) ?? 0) + 1);
  for (const item of shapes) {
    const { shape: s, layer } = item;
    if (s.kind === 'circle' && s.radius * unit <= SMALL / 2 && (radii.get(ring(item)) ?? 0) >= 3) {
      marks.push({ x: s.center.x, y: s.center.y, z: 0, layer, kind: 'circle' });
      continue;
    }
    const ends = s.kind === 'line' ? [s.a, s.b] : s.kind === 'polyline' && s.path.points.length === 2 ? s.path.points : null; // prettier-ignore
    const [a, b] = ends ?? [];
    if (!a || !b || Math.hypot(b.x - a.x, b.y - a.y) * unit > SMALL) {
      rest.push(item);
      continue;
    }
    const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
    const key = `${layer} ${near({ x: mid.x * unit, y: mid.y * unit })}`;
    const other = cross.get(key);
    const [u, v] = [Math.hypot(b.x - a.x, b.y - a.y), other ? Math.hypot(other.b.x - other.a.x, other.b.y - other.a.y) : 0]; // prettier-ignore
    const sin = other ? Math.abs((b.x - a.x) * (other.b.y - other.a.y) - (b.y - a.y) * (other.b.x - other.a.x)) / (u * v || 1) : 0; // prettier-ignore
    if (other && Math.abs(u - v) < u * 0.1 && sin > 0.8) {
      cross.delete(key);
      marks.push({ ...mid, z: 0, layer, kind: 'cross' });
    } else cross.set(key, { a, b, item });
  }
  return { marks, rest: [...rest, ...[...cross.values()].map((c) => c.item)] };
}

const ORDER: readonly MarkKind[] = ['point', 'block', 'cross', 'circle'];

/** Body z různých druhů na jednom místě (kroužek kolem bodu) jsou jeden bod; dva stejného druhu zůstanou. */
function single(marks: Raw['marks'], unit: number): Raw['marks'] {
  const at = new Map<string, MarkKind>();
  const key = (m: Vec2) => near({ x: m.x * unit, y: m.y * unit });
  for (const kind of ORDER)
    for (const m of marks) if (m.kind === kind && !at.has(key(m))) at.set(key(m), kind);
  return marks.filter((m) => at.get(key(m)) === m.kind);
}

export const DECIMAL = /^[+-]?\d{1,4}[.,]\d{1,3}$/;

function textKind(t: string): TextKind {
  if (DECIMAL.test(t)) return 'dec';
  if (/^\d{1,15}$/.test(t)) return 'int';
  return /^\d+\/\d+$/.test(t) ? 'frac' : 'text';
}

const lineOf = (s: DraftShape): readonly Vec2[] =>
  s.kind === 'polyline' ? pathPoints(s.path) : s.kind === 'text' || s.kind === 'hatch' ? [] : segmentsPoints(shapeSegments(s)); // prettier-ignore

/** Obsah výkresu v metrech, rozdělený podle hladiny a druhu. */
export function readDrawing(text: string): DrawingContent {
  const file = readDxfFile(text);
  const reader = new Reader(file);
  reader.walk(file.entities, IDENTITY, null, 0);
  const { raw } = reader;
  const unit = unitOf(raw, file.insunits);
  const got = symbols(raw.shapes, unit);
  const rows = new Map<string, { layer: string; kind: RowKind; count: number; sample?: string }>();
  const add = (layer: string, kind: RowKind, sample?: string, name = ''): string => {
    const key = `${layer}|${kind}${name && ` ${name}`}`;
    const row = rows.get(key);
    if (row) row.count++;
    else rows.set(key, { layer, kind, count: 1, ...(sample && { sample }) });
    return key;
  };
  const at = (p: Vec2) => ({ x: p.x * unit, y: p.y * unit });
  const marks = single([...raw.marks, ...got.marks], unit).map((m) => ({ ...at(m), z: m.z * unit, row: add(m.layer, m.kind, m.name, m.name), ...(m.insert && { insert: m.insert }) })); // prettier-ignore
  // Desetinná čísla jinou velikostí písma (kóty, popisy vrstevnic) jsou v hladině zvlášť.
  const sizes = new Map<string, number>();
  for (const layer of new Set(raw.texts.map((t) => t.layer)))
    sizes.set(
      layer,
      median(raw.texts.filter((t) => t.layer === layer && DECIMAL.test(t.text)).map((t) => t.h)),
    );
  const texts = raw.texts.map(({ layer, ...t }): DrawText => {
    const kind = textKind(t.text);
    const usual = Math.abs(t.h / (sizes.get(layer) as number) - 1) < 0.25;
    return {
      ...t,
      ...at(t),
      h: t.h * unit,
      row: add(layer, kind === 'dec' && !usual ? 'decOther' : kind, t.text),
    };
  });
  const lines = got.rest
    .map(({ shape, layer, z }) => ({ raw: lineOf(shape), layer, z }))
    .filter((l) => l.raw.length > 1)
    .map(({ raw: list, layer, z }): DrawLine => {
      const zs = z && list.map((p) => z(p, unit));
      return { points: list.map(at), row: add(layer, 'lines'), ...(zs?.some((v) => v !== null) && { zs }) };
    });
  for (const [layer, n] of raw.dims) rows.set(`${layer}|dims`, { layer, kind: 'dims', count: n });
  return { marks, texts, lines, unit, rows: [...rows].map(([key, r]) => ({ key, ...r })) };
}
