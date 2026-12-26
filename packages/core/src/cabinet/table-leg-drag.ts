// Tah a umístění nohy stolu v editoru nábytku (etapa 4 nohy): přichycení osy k pravidlu podnože, k ose stolu, do řady
// s ostatními nohami a souměrně k protější, jinak po 5 mm od kraje desky (Alt po 1 mm); živé míry od hran desky.
// Lub se posouvá jen přidaný, obvodový jde s nohama.
import type { Vec2 } from '../geometry/index.ts';
import type { Model } from '../model/types.ts';
import type { EditorDim } from './editor-spaces.ts';
import { dimOf } from './leg-drag.ts';
import type { CabinetProfilePart } from './profile-part.ts';
import { barSize, CORNERS, legAxes, type BarSize } from './table-bar-place.ts';
import { barKeyOf, barsOf, hasLegs, tableSetup } from './table-bar-edit.ts';
import { barKind, barRoll, type BarKind } from './table-bars.ts';
import type { BarPlan } from './table-bar-add.ts';
import { TABLE_GEN, type TableParams } from './table.ts';
import type { Cabinet, CabinetDimView } from './types.ts';

const STEP = 5;
type Axis = 'x' | 'y';

/** Lub vede přes hloubku desky. */
const across = (p: Pick<CabinetProfilePart, 'path'>) => {
  const [a, b] = [p.path[0], p.path.at(-1)];
  return !!a && !!b && Math.abs(b.y - a.y) > Math.abs(b.x - a.x);
};

/** Osy, ve kterých jde dílec stolu posunout. */
function freeAxes(p: CabinetProfilePart): readonly Axis[] {
  const key = barKeyOf(p.gen);
  if (!key) return [];
  if (barKind(key) === 'leg') return ['x', 'y'];
  return key.startsWith('rail:a') ? [across(p) ? 'x' : 'y'] : [];
}

/** Jde noha nebo lub posunout myší? */
export const isMovableBar = (c: Cabinet, p: CabinetProfilePart | undefined): boolean =>
  !!p && !p.locked && hasLegs(c) && freeAxes(p).length > 0;

/** Šířka průřezu v ose x a y desky. */
function sizeOf(
  m: Model,
  p: Pick<CabinetProfilePart, 'profileId' | 'roll' | 'path'>,
  kind: BarKind,
): BarSize {
  const prof = m.profiles[p.profileId];
  const z = prof ? barSize(prof, p.roll ?? 0) : { w: 0, h: 0 };
  return kind === 'leg' ? z : { w: z.w, h: z.w };
}

export interface BarSnap {
  /** Osa po přichycení (chybějící souřadnici pohled nezná). */
  readonly x?: number;
  readonly y?: number;
  readonly label: string;
}

interface Try {
  readonly at: number;
  readonly label: string;
}

/** Osa `v` přichycená k první blízké možnosti, jinak zaokrouhlená mezera ke kraji. */
function settle(v: number, len: number, size: number, tries: readonly Try[], free: boolean, tol: number) {
  const near = (t: Try) => Math.abs(t.at - v);
  const hit = free ? undefined : tries.filter((t) => near(t) <= tol).sort((a, b) => near(a) - near(b))[0];
  const inside = (x: number) => Math.min(Math.max(x, size / 2), len - size / 2);
  const step = free ? 1 : STEP;
  const low = v <= len / 2;
  const gap = Math.round(((low ? v : len - v) - size / 2) / step) * step;
  const at = inside(hit?.at ?? (low ? gap + size / 2 : len - gap - size / 2));
  return { at: Math.round(at * 10) / 10, label: hit?.label ?? '' };
}

interface SnapIn {
  readonly kind: BarKind;
  readonly size: BarSize;
  readonly axes: readonly Axis[];
  readonly to: { readonly x?: number; readonly y?: number };
  /** Tažený dílec (k sobě samému se nepřichytí). */
  readonly key?: string | undefined;
  /** Táhnou se všechny souměrně: ostatní nohy jdou s ní. */
  readonly all?: boolean;
  readonly free: boolean;
  readonly tol: number;
}

/** Popisek přichycení obou os; bez přichycení prázdný (mezery ukazují živé míry). */
const joined = (l: { x?: string; y?: string }) => [...new Set([l.x, l.y].filter(Boolean))].join(', ');

function snap(m: Model, c: Cabinet, s: SnapIn) {
  const { p } = tableSetup(c);
  const auto = legAxes(p, s.size);
  // Se všemi jdou rohové nohy společně; přidaná se přichytí jako sama.
  const together = !!s.all && !!s.key && !!CORNERS[s.key];
  const legs = together ? [] : barsOf(m, c).filter((b) => b.kind === 'leg' && b.key !== s.key);
  const out: { x?: number; y?: number } = {};
  const labels: { x?: string; y?: string } = {};
  for (const axis of s.axes) {
    const v = s.to[axis];
    if (v === undefined) continue;
    const len = axis === 'x' ? p.width : p.depth;
    const [lo, hi] = axis === 'x' ? auto.xs : auto.ys;
    const at = legs.map((b) => (b.path[0] as Vec2)[axis]);
    const tries: Try[] = [
      ...(together ? [] : [{ at: len / 2, label: 'osa stolu' }]),
      ...at.map((x) => ({ at: x, label: 'v řadě s nohou' })),
      ...at.map((x) => ({ at: len - x, label: 'souměrně' })),
      ...(together ? [] : [lo, hi].map((x) => ({ at: x, label: 'v řadě s rohovými' }))),
    ];
    const r = settle(v, len, axis === 'x' ? s.size.w : s.size.h, tries, s.free, s.tol);
    out[axis] = r.at;
    labels[axis] = r.label;
  }
  return { ...out, label: labels };
}

/** Tah nohy nebo přidaného lubu na osu `to`; výsledek je vstup příkazu cabinet.setTableLeg. */
export function dragBar(
  m: Model,
  c: Cabinet,
  part: CabinetProfilePart,
  to: { readonly x?: number; readonly y?: number },
  o: { readonly all: boolean; readonly free: boolean; readonly tol: number },
): BarSnap | null {
  const key = barKeyOf(part.gen);
  if (!key || !isMovableBar(c, part)) return null;
  const kind = barKind(key);
  const r = snap(m, c, { ...o, kind, size: sizeOf(m, part, kind), axes: freeAxes(part), to, key });
  return { ...r, label: joined(r.label) };
}

/** Místo nové nohy nebo lubu pod kurzorem. */
export function snapNewBar(
  m: Model,
  c: Cabinet,
  kind: BarKind,
  to: Vec2,
  o: { free: boolean; tol: number; across: boolean },
) {
  const t = c.table as TableParams;
  const prof = m.profiles[(kind === 'rail' ? t.railProfileId : undefined) ?? t.profileId ?? ''];
  const z = prof ? barSize(prof, barRoll(t, kind, prof)) : { w: 0, h: 0 };
  const size = kind === 'leg' ? z : { w: z.w, h: z.w };
  const s = snap(m, c, { ...{ free: o.free, tol: o.tol }, kind, size, axes: ['x', 'y'], to });
  // Lub se přichytí jen napříč; podél své osy míří tam, kde je kurzor (obvodový lub se hledá u kraje).
  if (kind === 'leg') return { at: { x: s.x ?? to.x, y: s.y ?? to.y }, label: joined(s.label) };
  return o.across
    ? { at: { x: s.x ?? to.x, y: to.y }, label: s.label.x ?? '' }
    : { at: { x: to.x, y: s.y ?? to.y }, label: s.label.y ?? '' };
}

interface Box {
  readonly x0: number;
  readonly x1: number;
  readonly y0: number;
  readonly y1: number;
}

function boxOf(m: Model, p: CabinetProfilePart): Box {
  const key = barKeyOf(p.gen) ?? '';
  const kind = barKind(key);
  const z = sizeOf(m, p, kind);
  const [hx, hy] = kind === 'leg' ? [z.w / 2, z.h / 2] : across(p) ? [z.w / 2, 0] : [0, z.w / 2];
  const [xs, ys] = [p.path.map((q) => q.x), p.path.map((q) => q.y)];
  return {
    x0: Math.min(...xs) - hx,
    x1: Math.max(...xs) + hx,
    y0: Math.min(...ys) - hy,
    y1: Math.max(...ys) + hy,
  };
}

/** Obrys nohy nebo lubu v půdorysu ve vlastní soustavě stolu (náhled). */
export function barRing(m: Model, p: CabinetProfilePart): Vec2[] {
  const b = boxOf(m, p);
  return [
    { x: b.x0, y: b.y0 },
    { x: b.x1, y: b.y0 },
    { x: b.x1, y: b.y1 },
    { x: b.x0, y: b.y1 },
  ];
}

/** Mezera nohy nebo přidaného lubu k bližšímu kraji desky (uprostřed k oběma); `half` = půl průřezu. */
export interface BarGap {
  readonly axis: Axis;
  readonly from: 'low' | 'high';
  readonly half: number;
  readonly len: number;
  readonly value: number;
}

export function barGaps(m: Model, c: Cabinet, p: CabinetProfilePart): BarGap[] {
  const t = c.table;
  if (!t || !hasLegs(c)) return [];
  const b = boxOf(m, p);
  return freeAxes(p).flatMap((axis) => {
    const [lo, hi, len] = axis === 'x' ? [b.x0, b.x1, t.width] : [b.y0, b.y1, t.depth];
    const one = (from: 'low' | 'high') => ({
      ...{ axis, from, half: (hi - lo) / 2, len },
      value: Math.round((from === 'low' ? lo : len - hi) * 10) / 10,
    });
    if (Math.abs(lo - (len - hi)) < 1) return [one('low'), one('high')];
    return [one(lo < len - hi ? 'low' : 'high')];
  });
}

/** Osa nohy (vstup cabinet.setTableLeg) pro mezeru `v` ke kraji. */
export const gapAxis = (
  g: Pick<BarGap, 'axis' | 'from' | 'half' | 'len'>,
  v: number,
): { x?: number; y?: number } => ({
  [g.axis]: g.from === 'low' ? v + g.half : g.len - v - g.half,
});

/** Míry nohy nebo přidaného lubu od hran desky: k bližšímu kraji, uprostřed k oběma. */
export function barDims(m: Model, c: Cabinet, view: CabinetDimView, p: CabinetProfilePart): EditorDim[] {
  const b = boxOf(m, p);
  // Níž u podlahy: uprostřed nohy by číslo překáželo dalšímu kliku.
  const [z0, z1] = [p.path[0]?.z ?? 0, p.path.at(-1)?.z ?? 0];
  const up = z0 + (z1 - z0) / 4;
  const mid = { x: (b.x0 + b.x1) / 2, y: (b.y0 + b.y1) / 2 };
  return barGaps(m, c, p)
    .filter((g) => view !== (g.axis === 'x' ? 'section' : 'front'))
    .map(({ axis, from, half, len }) => {
      const [lo, hi] = axis === 'x' ? [b.x0, b.x1] : [b.y0, b.y1];
      const on = (v: number): Vec2 =>
        view !== 'plan' ? { x: v, y: up } : axis === 'x' ? { x: v, y: mid.y } : { x: mid.x, y: v };
      const target = { kind: 'tableLeg' as const, partId: p.id, axis, from, half, len };
      return dimOf(m, c, view, from === 'low' ? [on(0), on(lo)] : [on(len), on(hi)], target);
    });
}

/** Noha nebo lub, který klik přidá (náhled pod kurzorem). */
export function previewBar(m: Model, c: Cabinet, plan: BarPlan): CabinetProfilePart | null {
  const removed = (c.removed ?? []).filter((g) => g !== plan.restore);
  const b = barsOf(m, { ...c, table: plan.table, removed }).find((x) => x.key === plan.key);
  return b
    ? {
        id: '',
        role: 'base',
        gen: TABLE_GEN + b.key,
        name: b.name,
        profileId: b.profileId,
        roll: b.roll,
        path: b.path,
      }
    : null;
}
