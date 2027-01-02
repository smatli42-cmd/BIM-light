// Tabulka výkazu v mm papíru: stejné sloupce a řádky jako okno výkazu, s obrázkem ve druhém sloupci (řádek je
// tak vysoký a sloupec tak široký, jak obrázek potřebuje). Dlouhá tabulka se láme do pásů vedle sebe, každý
// má vlastní záhlaví. Písmo, podklady a čáry dává styl tabulky; rozvržení schedule-table-layout.ts.
import type { Primitive, Stroke } from '../drawing/primitives.ts';
import { shownText } from '../table-style/measure.ts';
import type { TableLine, TablePartLook } from '../table-style/types.ts';
import { gridLine, ownStrips, ROW, STRIP_GAP, type Strip } from './schedule-cells.ts';
import { movePrimitive } from './schedule-picture.ts';
import {
  cellLook,
  rowKind,
  textHeight,
  type Column,
  type Row,
  type TableLayout,
} from './schedule-table-layout.ts';

type Point = readonly [number, number];

/** Text podle části tabulky; `plain` = na podkladu, bez lemovky barvy papíru. */
export const partText = (
  p: TablePartLook,
  c: { x: number; y: number; text: string; align: 'left' | 'center' | 'right'; plain: boolean },
  base: string,
  source: Primitive['source'],
): Primitive => ({
  kind: 'text',
  at: { x: c.x, y: c.y },
  text: shownText(p, c.text),
  heightMm: p.size,
  angle: 0,
  align: c.align,
  bold: p.bold,
  ...(p.italic && { italic: true }),
  ...(p.font && { font: p.font }),
  ...(p.spacing > 0 && { spacingMm: p.spacing }),
  ...(c.plain && { plain: true as const }),
  color: p.color ?? base,
  source,
});

/** Zarovnání buňky: sloupec, část tabulky, jinak podle obsahu (čísla vpravo). */
function cellAlign(l: TableLayout, r: Row, c: Column | undefined, p: TablePartLook) {
  if (r.kind === 'group') return p.align ?? 'left';
  const own = c?.look.align ?? p.align;
  if (own) return own;
  const f = c?.field;
  const unit = (r.kind !== 'head' || !l.style.unitHeadLeft) && !!f?.unit;
  return f?.right || unit ? 'right' : 'left';
}

/** Podklad buňky: část tabulky, u řádků jinak podbarvení každého druhého. */
const cellFill = (l: TableLayout, r: Row, p: TablePartLook): string | null =>
  p.fill ?? (r.kind === 'item' && r.odd ? l.style.zebra : null);

/** Obdélník podkladu. */
export const fillBox = (a: Point, b: Point, color: string, source: Primitive['source']): Primitive => ({
  kind: 'fill',
  polygon: [
    { x: a[0], y: b[1] },
    { x: b[0], y: b[1] },
    { x: b[0], y: a[1] },
    { x: a[0], y: a[1] },
  ],
  color,
  transparency: 0,
  source,
});

/** Podklady řádku; buňky stejné barvy vedle sebe jsou jeden obdélník. */
function drawFills(l: TableLayout, r: Row, xs: readonly number[], y: number, id: string): Primitive[] {
  const out: { x0: number; x1: number; color: string }[] = [];
  l.columns.forEach((c, i) => {
    const color = cellFill(l, r, cellLook(l.style, r.kind, i, c.field));
    const [x0, x1] = [xs[i] ?? 0, xs[i + 1] ?? 0];
    const last = out.at(-1);
    if (color && last?.color === color && last.x1 === x0) last.x1 = x1;
    else if (color) out.push({ x0, x1, color });
  });
  const source = { role: 'scheduleFill', elementId: id };
  return out.map((b) => fillBox([b.x0, y], [b.x1, y - r.height], b.color, source));
}

/** Texty a obrázek jednoho řádku; `y` = horní čára řádku, `xs` = svislé čáry. */
function drawRow(l: TableLayout, r: Row, xs: readonly number[], y: number, id: string): Primitive[] {
  const s = l.style;
  const slot = l.columns.findIndex((c) => !c.field);
  const out = r.cells.flatMap((cell, i) => {
    const column = l.columns[i];
    const p = cellLook(s, r.kind, i, r.kind === 'group' ? undefined : column?.field);
    const align = cellAlign(l, r, column, p);
    const [x0, x1] = [xs[i] ?? 0, (r.kind === 'group' ? xs.at(-1) : xs[i + 1]) ?? 0];
    const x = align === 'left' ? x0 + s.pad : align === 'right' ? x1 - s.pad : (x0 + x1) / 2;
    const free = r.height - textHeight(s, p, cell.length || 1);
    const valign = p.valign ?? (slot < 0 ? 'top' : 'middle');
    const drop = valign === 'top' ? 0 : valign === 'middle' ? free / 2 : free;
    return cell.flatMap((text, n) => {
      const at = { x, y: y - drop - (p.size * ROW) / 2 - n * p.size * s.leading };
      const source = { role: 'scheduleText', elementId: id };
      return text
        ? [partText(p, { ...at, text, align, plain: !!cellFill(l, r, p) }, l.look.color, source)]
        : [];
    });
  });
  if (!r.picture || slot < 0) return out;
  const px = (xs[slot] ?? 0) + ((l.columns[slot]?.width ?? 0) - r.picture.w) / 2;
  const py = y - (r.height + r.picture.h) / 2;
  return [
    ...out,
    ...r.picture.primitives.map((p) => movePrimitive(p, (q) => ({ x: q.x + px, y: q.y + py }))),
  ];
}

/** Čára tabulky jako tah perem; žádná = nic. */
const strokeOf = (l: TableLayout, k: TableLine): Stroke | null =>
  k.pen === null ? null : { pen: k.pen, color: k.color ?? l.look.color, lineType: k.lineType };

/** Obrys jednou uzavřenou čarou (rohy bez mezer); jiná dolní hrana = čtyři samostatné čáry. */
function drawOutline(l: TableLayout, xs: readonly number[], bottom: number, id: string): Primitive[] {
  const outer = strokeOf(l, l.style.lines.outer);
  if (!outer) return [];
  const [left, right] = [xs[0] ?? 0, xs.at(-1) ?? 0];
  if (l.style.bottomLine) return [left, right].map((x) => gridLine([x, 0], [x, bottom], outer, id));
  const points = [
    { x: left, y: 0 },
    { x: right, y: 0 },
    { x: right, y: bottom },
    { x: left, y: bottom },
  ];
  return [
    { kind: 'line', points, closed: true, stroke: outer, source: { role: 'scheduleGrid', elementId: id } },
  ];
}

/** Kterou čarou je vodorovná `k` shora; obrys vcelku kreslí `drawOutline`. */
function rowLine(l: TableLayout, rows: readonly Row[], k: number): TableLine | null {
  const { lines, bottomLine } = l.style;
  if (k === 0) return bottomLine && lines.outer;
  if (k === rows.length) return bottomLine && (k === 1 ? lines.outer : bottomLine);
  if (k === 1) return lines.head;
  return rowKind(rows[k]?.kind ?? 'item') === 'total' ? lines.total : lines.row;
}

/** Čáry pásu: `ys` = vodorovné shora dolů; záhlaví skupiny je jedna buňka přes celou šířku. */
function drawGrid(l: TableLayout, rows: readonly Row[], xs: number[], ys: number[], id: string): Primitive[] {
  const [left, right, bottom] = [xs[0] ?? 0, xs.at(-1) ?? 0, ys.at(-1) ?? 0];
  const across = ys.flatMap((y, k) => {
    const line = rowLine(l, rows, k);
    const stroke = line && strokeOf(l, line);
    return stroke ? [gridLine([left, y], [right, y], stroke, id)] : [];
  });
  const inner = xs.slice(1, -1).map((x, i) => {
    const { side, col } = l.style.lines;
    return [x, strokeOf(l, i === 0 ? side : col)] as const;
  });
  const down = rows.flatMap((r, k) =>
    r.kind === 'group'
      ? []
      : inner.flatMap(([x, stroke]) =>
          stroke ? [gridLine([x, ys[k] ?? 0], [x, ys[k + 1] ?? 0], stroke, id)] : [],
        ),
  );
  const outline = drawOutline(l, xs, bottom, id);
  return l.style.bottomLine ? [...across, ...outline, ...down] : [...across, ...down, ...outline];
}

/** Svislé a vodorovné čáry pásu `i`, který začíná řádkem `s.from`; horní hrana je v 0. */
export function stripLines(l: TableLayout, s: Strip, i: number) {
  const x0 = i * (l.width + STRIP_GAP);
  const xs = l.columns.reduce<number[]>((a, c) => [...a, (a.at(-1) ?? 0) + c.width], [x0]);
  const rows = [l.head, ...l.rows.slice(s.from, s.to)];
  const ys = rows.reduce<number[]>((a, r) => [...a, (a.at(-1) ?? 0) - r.height], [0]);
  return { xs, ys, rows };
}

/** Kresba pásů tabulky vedle sebe; levý horní roh v 0,0. */
export function drawTable(
  l: TableLayout,
  id: string,
  part?: Strip,
): { primitives: Primitive[]; width: number; bottom: number } {
  const own = ownStrips(l.strips, part);
  let bottom = 0;
  const primitives = own.flatMap((s, i) => {
    const { xs, ys, rows } = stripLines(l, s, i);
    bottom = Math.min(bottom, ys.at(-1) ?? 0);
    const fills = rows.flatMap((r, k) => drawFills(l, r, xs, ys[k] ?? 0, id));
    const texts = rows.flatMap((r, k) => drawRow(l, r, xs, ys[k] ?? 0, id));
    return [...fills, ...texts, ...drawGrid(l, rows, xs, ys, id)];
  });
  return { primitives, width: own.length * (l.width + STRIP_GAP) - STRIP_GAP, bottom };
}
