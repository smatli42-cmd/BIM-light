// Automatické kóty editoru šablon (PS6, maketa kap. 3 bod 6): míra šablony = název a hodnota (klik ji zkusí
// přepsat), vztah kurzivou, ostatní šedé číslo. Kóta vznikne ze vzorce dílu: rozměr nebo poloha, která je přesně
// jedna míra nebo vztah. Každá míra je v jednom pohledu jen jednou; popisky, čáry a barvy kreslí editor.
import type { CustomTemplateDef, Formula, PartDef } from '../custom-types.ts';
import type { FormulaValue } from '../formula/ast.ts';
import type { TemplateEvaluation } from '../evaluate-template.ts';
import type { PartSolid } from '../parts.ts';
import type { CheckGap } from './check-gap.ts';
import { constantOf } from './expr.ts';
import { sizeMeasure, SIZE_OF, type Axis } from './size-expr.ts';
import { VIEW_AXES, type TemplateView } from './view-shapes.ts';

export type DimKind = 'measure' | 'relation' | 'number' | 'finding';

export interface TemplateDim {
  readonly dir: 'h' | 'v';
  readonly kind: DimKind;
  /** Úsek v mm kusu po ose kóty. */
  readonly from: number;
  readonly to: number;
  /** Řada od kresby ven (0 = nejblíž); svislé: strana kresby. */
  readonly row: number;
  readonly side: 'start' | 'end';
  /** Míra nebo vztah. */
  readonly key?: string;
  readonly value: number;
  /** Kóta uvnitř kresby (nález) – poloha napříč v mm. */
  readonly at?: number;
  /** Nejmenší přípustná hodnota (nález). */
  readonly required?: number;
  /** Vzorec, ze kterého číslo je (`parts.n.x`) – nástroj Kóta míry z něj udělá míru. */
  readonly path?: string;
}

export interface DimOptions {
  /** Vybraný díl: jeho rozměry mají přednost. */
  readonly part?: string | null;
  /** Nástroj Kóta míry: všechny rozměry vybraného dílu i jako čísla. */
  readonly all?: boolean;
  readonly gap?: CheckGap | null;
}

interface Segment {
  readonly from: number;
  readonly to: number;
  readonly kind: DimKind;
  readonly key?: string;
  readonly path?: string;
}

const nameOf = (f: Formula | undefined): string => (typeof f === 'string' ? f.trim() : '');

/** Úsek kóty ze vzorce: jméno míry, jméno vztahu, jinak číslo. */
function segment(
  d: CustomTemplateDef,
  f: Formula | undefined,
  from: number,
  to: number,
  path: string,
): Segment {
  const name = nameOf(f);
  if (d.params.some((p) => p.key === name)) return { from, to, kind: 'measure', key: name, path };
  if ((d.derived ?? []).some((x) => x.key === name)) return { from, to, kind: 'relation', key: name, path };
  return { from, to, kind: 'number', path };
}

/** Kopie dílu nejblíž začátku osy. */
const firstCopy = (solids: readonly PartSolid[], id: string, axis: Axis) =>
  solids.filter((s) => s.part === id).sort((a, b) => a[axis] - b[axis])[0];

/** Úseky dílu v ose: poloha od kraje a rozměr. */
function partSegments(d: CustomTemplateDef, solids: readonly PartSolid[], p: PartDef, axis: Axis): Segment[] {
  const s = firstCopy(solids, p.id, axis);
  if (!s) return [];
  const size = SIZE_OF[axis];
  const [a, b] = [s[axis], s[axis] + s[size]];
  return [
    ...(Math.abs(a) > 0.05
      ? [segment(d, p[axis], Math.min(0, a), Math.max(0, a), `parts.${p.id}.${axis}`)]
      : []),
    ...(b - a > 0.05 ? [segment(d, p[size], a, b, `parts.${p.id}.${size}`)] : []),
  ];
}

const overlaps = (a: Segment, b: Segment) => a.from < b.to - 0.05 && b.from < a.to - 0.05;

/** Rozdělí úseky do řad tak, aby se v řadě nepřekrývaly. */
function inRows(list: readonly Segment[]): { s: Segment; row: number }[] {
  const out: { s: Segment; row: number }[] = [];
  for (const s of list) {
    let row = 0;
    while (out.some((o) => o.row === row && overlaps(o.s, s))) row++;
    out.push({ s, row });
  }
  return out;
}

/** Vybraný díl s vlastními čísly má řadu jen pro sebe: míry ostatních dílů nepřidají další (maketa A7). */
function pickedRow(c: Ctx, axis: Axis, rows: { s: Segment; row: number }[]) {
  const own = `parts.${c.o.part}.${axis}`;
  if (c.o.all || !rows.some((x) => x.s.kind === 'number' && x.s.path === own)) return rows;
  return rows.filter((x) => x.row === 0);
}

const makeDim = (dir: 'h' | 'v', side: 'start' | 'end', s: Segment, row: number): TemplateDim => ({
  ...{ dir, side, row, from: s.from, to: s.to, kind: s.kind, value: s.to - s.from },
  ...(s.key !== undefined && { key: s.key }),
  ...(s.path !== undefined && { path: s.path }),
});

/** Celkový rozměr kusu v ose; bez míry šedé číslo obálky. */
function total(
  d: CustomTemplateDef,
  values: Readonly<Record<string, FormulaValue>>,
  axis: Axis,
  size: number,
) {
  const key = sizeMeasure(d, axis);
  const v = key === undefined ? size : values[key];
  const to = typeof v === 'number' ? v : size;
  if (to <= 0) return null;
  return { from: 0, to, kind: key ? 'measure' : 'number', ...(key && { key }) } as Segment;
}

/** Úseky dílů v ose bez těch, které už jsou jinde (celková míra, jiný pohled). */
function axisSegments(c: Ctx, axis: Axis, skip: ReadonlySet<string>): Segment[] {
  const { d, e, o } = c;
  const used = new Set(skip);
  const picked = d.parts.find((p) => p.id === o.part);
  const order = picked ? [picked, ...d.parts.filter((p) => p !== picked)] : d.parts;
  const out: Segment[] = [];
  for (const p of order) {
    const segs = partSegments(d, e.solids, p, axis);
    const named = segs.filter((s) => s.kind !== 'number' && s.key && !used.has(s.key));
    // Čísla jen u dílu, který je vybraný, nebo u toho, od kterého řada kót začíná.
    const isOwn = p === picked && (o.all || axis !== 'z') && !segs.some((s) => s.key && skip.has(s.key));
    const isLead = !out.length && axis !== 'z' && !picked && named.length > 0;
    const isAll = p === picked && o.all;
    for (const s of segs) {
      const wanted = s.key
        ? named.includes(s)
        : isOwn || isLead || isAll || leads(c, p, picked, named, s, axis);
      if (!wanted || out.some((x) => overlaps(x, s) && s.kind === 'number' && !isAll)) continue;
      out.push(s);
      if (s.key) used.add(s.key);
    }
  }
  return out;
}

/** Vybraný díl jde přes celý kus: řadu začíná první díl s vlastní mírou jako bez výběru. */
function leads(
  c: Ctx,
  p: PartDef,
  picked: PartDef | undefined,
  named: readonly Segment[],
  s: Segment,
  axis: Axis,
) {
  if (!picked || p === picked || axis === 'z' || !named.length) return false;
  const own = partSegments(c.d, c.e.solids, picked, axis);
  return own.length === 1 && own[0]?.from === 0 && s.from === 0 && constantOf(p[axis]) !== null;
}

interface Ctx {
  readonly d: CustomTemplateDef;
  readonly e: TemplateEvaluation;
  readonly o: DimOptions;
}

/** Míry, které už ukazuje pohled zepředu (ostatní pohledy je neopakují, jen celkové rozměry). */
function shownInFront(c: Ctx): Set<string> {
  const dims = templateDims(c.d, c.e, 'front', {});
  return new Set(dims.flatMap((x) => (x.key ? [x.key] : [])));
}

/** Kóty pohledu pro spočtenou šablonu. */
export function templateDims(
  d: CustomTemplateDef,
  e: TemplateEvaluation,
  view: TemplateView,
  o: DimOptions = {},
): TemplateDim[] {
  const c: Ctx = { d, e, o };
  const [h, v] = VIEW_AXES[view];
  const env = { x: e.envelope.w, y: e.envelope.d, z: e.envelope.h };
  const width = total(d, e.values, h, env[h]);
  const height = total(d, e.values, v, env[v]);
  const overall = [width?.key, height?.key].flatMap((k) => (k ? [k] : []));
  const skip = new Set([...overall, ...(view === 'front' ? [] : shownInFront(c))]);
  const across = pickedRow(c, h, inRows(axisSegments(c, h, skip)));
  const last = across.length ? Math.max(...across.map((x) => x.row)) + 1 : 0;
  const up = inRows(axisSegments(c, v, new Set([...skip, ...across.flatMap((x) => x.s.key ?? [])])));
  return [
    ...across.map((x) => makeDim('h', 'end', x.s, x.row)),
    ...(width ? [makeDim('h', 'end', width, last)] : []),
    ...(height ? [makeDim('v', 'start', height, 0)] : []),
    ...up.map((x) => makeDim('v', 'end', x.s, x.row)),
    ...gapDim(view, o.gap ?? null, env),
  ];
}

/** Červená kóta nálezu uvnitř kresby: kolik zbývá a kolik má být. */
function gapDim(view: TemplateView, g: CheckGap | null, env: Readonly<Record<Axis, number>>): TemplateDim[] {
  const [h, v] = VIEW_AXES[view];
  if (!g || (g.axis !== h && g.axis !== v)) return [];
  const across = g.axis === h ? v : h;
  const dir = g.axis === h ? 'h' : 'v';
  const [from, to] = [Math.min(g.from, g.to), Math.max(g.from, g.to)];
  return [
    {
      dir,
      side: 'end',
      row: 0,
      kind: 'finding',
      from,
      to,
      value: g.actual,
      at: env[across] * 0.3,
      required: g.required,
    },
  ];
}
