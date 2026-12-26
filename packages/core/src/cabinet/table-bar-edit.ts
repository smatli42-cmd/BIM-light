// Změny noh a lubů stolu nad parametry stolu (etapa 4 nohy): všechny naráz, jedna zvlášť, přidat, smazat, vrátit
// automatickou. Počítá jen nové TableParams, stůl z nich přestaví příkaz (commands/cabinet/table-legs.ts).
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { roleThickness } from './roles.ts';
import { legSize } from './table-leg-shape.ts';
import { barSize, CORNERS, legAxes, type BarSize } from './table-bar-place.ts';
import { barKind, barRoll, FRAME_RAILS, tableBars, type BarKind, type BarShape } from './table-bars.ts';
import { tableOutline } from './table-build.ts';
import {
  insetSideOf,
  TABLE_GEN,
  TABLE_INSET,
  type BarAt,
  type ShapedTable,
  type TableBar,
  type TableParams,
} from './table.ts';
import type { Cabinet } from './types.ts';

const NEAR = 0.5;
const r1 = (v: number) => Math.round(v * 10) / 10;

/** Stůl s obrysem desky, spodní líc desky a smazané dílce. */
export function tableSetup(c: Cabinet) {
  const p: ShapedTable = { ...(c.table as TableParams), outline: tableOutline(c, c.table as TableParams) };
  return { p, top: p.height - roleThickness(c.roles, 'tableTop'), removed: new Set(c.removed ?? []) };
}

/** Má stůl podnož z nohou (rám, nohy)? Centrální noha a vlastní podnož nohy k úpravě nemají. */
export const hasLegs = (c: Cabinet): boolean => c.table?.base === 'frame' || c.table?.base === 'legs';

/** Klíč nohy nebo lubu z dílce stolu (`table:leg:fl` → `leg:fl`); null = jiný dílec. */
export const barKeyOf = (gen: string | undefined): string | null => {
  const key = gen?.startsWith(TABLE_GEN) ? gen.slice(TABLE_GEN.length) : '';
  return /^(leg|rail):/.test(key) ? key : null;
};

/** Nohy a luby stolu podle parametrů (bez ručně zamčených úprav). */
export function barsOf(m: Model, c: Cabinet): BarShape[] {
  const { p, top, removed } = tableSetup(c);
  return hasLegs(c) ? tableBars(m, p, top, removed) : [];
}

/** Přidaná noha nebo lub (ne rohová noha a obvodový lub z pravidla). */
export const isAddedBar = (t: TableParams, key: string): boolean =>
  FRAME_RAILS[key] ? t.base !== 'frame' : !CORNERS[key];

/** Stůl bez prázdného seznamu a bez záznamů, které už nic nemění. */
function withBars(t: TableParams, bars: readonly TableBar[]): TableParams {
  const { bars: _b, ...rest } = t;
  const list = bars.filter((b) => isAddedBar(t, b.key) || Object.keys(b).length > 1);
  return list.length ? { ...rest, bars: list } : rest;
}

export const putBar = (t: TableParams, bar: TableBar): TableParams => {
  const list = t.bars ?? [];
  const has = list.some((b) => b.key === bar.key);
  return withBars(t, has ? list.map((b) => (b.key === bar.key ? bar : b)) : [...list, bar]);
};
const barAt = (t: TableParams, key: string): TableBar => t.bars?.find((b) => b.key === key) ?? { key };

/** Osa `v` na desce délky `len` jako poloha vázaná ke kraji nebo ose desky. */
function bound(
  v: number,
  len: number,
  auto: readonly [number, number],
  size: number,
  own?: 'low' | 'high',
): BarAt {
  if (!own && Math.abs(v - len / 2) <= NEAR) return { side: 'mid' };
  if (own !== 'high' && Math.abs(v - auto[0]) <= NEAR) return { side: 'low' };
  if (own !== 'low' && Math.abs(v - auto[1]) <= NEAR) return { side: 'high' };
  const side = own ?? (v < len / 4 ? 'low' : v > (3 * len) / 4 ? 'high' : 'mid');
  if (side === 'mid') return { side, d: r1(v - len / 2) };
  return { side, d: r1(Math.max(0, side === 'low' ? v - size / 2 : len - v - size / 2)) };
}

export interface BarEdit {
  readonly profileId?: Id;
  readonly roll?: number;
  /** Sklon (°), šířka paty (mm; 0 = bez zúžení) a noha z AI (null = zpět na profil). */
  readonly tilt?: number;
  readonly tip?: number;
  readonly typeId?: Id | null;
  /** Mezera od konce a od boku desky k líci nohy. */
  readonly inset?: number;
  readonly insetSide?: number;
  /** Osa ve vlastní soustavě stolu. */
  readonly x?: number;
  readonly y?: number;
}

const without = (b: TableBar, keys: readonly (keyof TableBar)[]): TableBar => ({
  key: b.key,
  ...(b.x && !keys.includes('x') && { x: b.x }),
  ...(b.y && !keys.includes('y') && { y: b.y }),
  ...(b.profileId && !keys.includes('profileId') && { profileId: b.profileId }),
  ...(b.roll !== undefined && !keys.includes('roll') && { roll: b.roll }),
  ...(b.tilt !== undefined && !keys.includes('tilt') && { tilt: b.tilt }),
  ...(b.tip !== undefined && !keys.includes('tip') && { tip: b.tip }),
  ...(b.typeId !== undefined && !keys.includes('typeId') && { typeId: b.typeId }),
});

/** Bez vlastních hodnot `keys` u nohou nebo lubů (společná hodnota platí pro všechny). */
const cleared = (
  t: TableParams,
  kind: BarKind,
  keys: readonly (keyof TableBar)[],
  only = (_: string) => true,
) =>
  withBars(
    t,
    (t.bars ?? []).map((b) => (barKind(b.key) === kind && only(b.key) ? without(b, keys) : b)),
  );

/** Přidaná noha stojí v ose `axis` na vlastním místě (ne v řadě s rohovými) – s ostatními se nehýbe. */
const ownPlace = (b: TableBar, axis: 'x' | 'y'): boolean => {
  const at = b[axis];
  return !CORNERS[b.key] && (!at || at.side === 'mid' || at.d !== undefined);
};

/** Osa nohy `x`, `y` převedená na společné odsazení všech; prostřední noha odsazení v té ose nemá. */
function commonInsets(p: ShapedTable, at: TableBar, size: BarSize, e: BarEdit) {
  if (p.shape === 'round') {
    if (e.inset !== undefined) return { inset: e.inset };
    const r = p.width / 2;
    const a = Math.max(...[e.x, e.y].map((v) => (v === undefined ? 0 : Math.abs(v - r))));
    return { inset: Math.max(0, r1(r - Math.SQRT2 * (a + Math.max(size.w, size.h) / 2))) };
  }
  const gap = (v: number | undefined, len: number, s: number, own: boolean) =>
    v === undefined || own ? undefined : r1(Math.max(0, (v <= len / 2 ? v : len - v) - s / 2));
  return {
    inset: e.inset ?? gap(e.x, p.width, size.w, ownPlace(at, 'x')),
    insetSide: e.insetSide ?? gap(e.y, p.depth, size.h, ownPlace(at, 'y')),
  };
}

/** Sklon, zúžení a tvar z AI všem nohám; noha z AI má sklon i zúžení ve svém tvaru. */
function shapeAllLegs(t0: TableParams, e: BarEdit): TableParams {
  let t = t0;
  if (e.typeId !== undefined || e.profileId) {
    const { legTypeId: _t, ...rest } = cleared(t, 'leg', ['typeId']);
    t = { ...rest, ...(e.typeId && { legTypeId: e.typeId }) };
  }
  if (e.tilt !== undefined || e.typeId) {
    const { legTilt: _t, ...rest } = cleared(t, 'leg', ['tilt']);
    t = { ...rest, ...(e.tilt && { legTilt: e.tilt }) };
  }
  if (e.tip !== undefined || e.typeId) {
    const { legTip: _t, ...rest } = cleared(t, 'leg', ['tip']);
    t = { ...rest, ...(e.tip && { legTip: e.tip }) };
  }
  return t;
}

/** Totéž jedné noze; hodnota jako u ostatních se neukládá, prostá noha mezi nohami z AI ano (null). */
function shapeLeg(t: TableParams, bar: TableBar, e: BarEdit): TableBar {
  let b = bar;
  if (e.typeId !== undefined || e.profileId) {
    b = without(b, ['typeId']);
    const typeId = e.typeId ?? null;
    if (typeId !== (t.legTypeId ?? null)) b = { ...b, typeId };
  }
  if (e.typeId) return without(b, ['tilt', 'tip']);
  if (e.tilt !== undefined) b = { ...b, tilt: e.tilt };
  if (e.tip !== undefined) b = { ...b, tip: e.tip };
  return b;
}

/** Úprava všech nohou; luby si při změně profilu nohou nechají dosavadní. */
function editAllLegs(m: Model, c: Cabinet, key: string, e: BarEdit): TableParams {
  const { p } = tableSetup(c);
  let t = c.table as TableParams;
  if (e.profileId) {
    const rail = t.railProfileId ?? t.profileId;
    const { railProfileId: _r, ...rest } = cleared(t, 'leg', ['profileId']);
    const rails = t.base === 'frame' || t.bars?.some((b) => barKind(b.key) === 'rail');
    t = {
      ...rest,
      profileId: e.profileId,
      ...(rails && rail && rail !== e.profileId && { railProfileId: rail }),
    };
  }
  if (e.roll !== undefined) {
    const { legRoll: _r, ...rest } = cleared(t, 'leg', ['roll']);
    t = { ...rest, ...(e.roll && { legRoll: e.roll }) };
  }
  t = shapeAllLegs(t, e);
  if ([e.inset, e.insetSide, e.x, e.y].every((v) => v === undefined)) return t;
  const shape = barsOf(m, c).find((b) => b.key === key);
  const bar = barAt(t, key);
  const self = {
    ...(e.x !== undefined && ownPlace(bar, 'x') && { x: e.x }),
    ...(e.y !== undefined && ownPlace(bar, 'y') && { y: e.y }),
  };
  if (Object.keys(self).length) t = putBar(t, movedBar(m, { ...c, table: t }, bar, self));
  if (p.shape === 'round' && !CORNERS[key]) return t;
  const to = commonInsets(p, bar, shape?.size ?? { w: 0, h: 0 }, e);
  const corner = (k: string) => !!CORNERS[k];
  if (to.inset !== undefined) {
    // Dosud společné odsazení od boků se změnou od konců nezmění.
    const side = p.shape === 'round' ? t.insetSide : insetSideOf(t);
    t = {
      ...cleared(t, 'leg', ['x'], corner),
      inset: to.inset,
      ...(side !== undefined && { insetSide: side }),
    };
  }
  if ('insetSide' in to && to.insetSide !== undefined)
    t = { ...cleared(t, 'leg', ['y'], corner), insetSide: to.insetSide };
  if (p.shape === 'round') return cleared(t, 'leg', ['x', 'y'], corner);
  const { insetSide, ...same } = t;
  return insetSide === (t.inset ?? TABLE_INSET) ? same : t;
}

function editAllRails(t: TableParams, e: BarEdit): TableParams {
  let out = t;
  if (e.profileId) {
    const { railProfileId: _r, ...rest } = cleared(out, 'rail', ['profileId']);
    out = { ...rest, ...(e.profileId !== t.profileId && { railProfileId: e.profileId }) };
  }
  return e.roll === undefined ? out : { ...cleared(out, 'rail', ['roll']), railRoll: e.roll };
}

/** Poloha jedné nohy nebo lubu po úpravě; velikost a automatické osy už s novým profilem. */
export function movedBar(m: Model, c: Cabinet, bar: TableBar, e: BarEdit): TableBar {
  const { p, top } = tableSetup(c);
  const kind = barKind(bar.key);
  const prof =
    m.profiles[bar.profileId ?? (kind === 'rail' ? p.railProfileId : undefined) ?? p.profileId ?? ''];
  if (!prof) return bar;
  const roll = barRoll(p, kind, prof, bar);
  const size = kind === 'leg' ? legSize(m, p, prof, roll, top, bar) : barSize(prof, roll);
  const [w, h] = kind === 'leg' ? [size.w, size.h] : [size.w, size.w];
  const auto = legAxes(p, kind === 'leg' ? size : { w, h });
  const corner = CORNERS[bar.key];
  const one = (axis: 'x' | 'y', v: number | undefined, d: number | undefined): BarAt | undefined => {
    const [len, a, s, own] =
      axis === 'x' ? [p.width, auto.xs, w, corner?.[0]] : [p.depth, auto.ys, h, corner?.[1]];
    const now = bar[axis];
    if (v !== undefined) return bound(v, len, a, s, own);
    if (d === undefined) return now;
    const side = own ?? (now?.side === 'high' ? 'high' : 'low');
    const rule = axis === 'x' ? (p.inset ?? TABLE_INSET) : insetSideOf(p);
    return d === rule && p.shape !== 'round' ? { side } : { side, d };
  };
  const [x, y] = [one('x', e.x, e.inset), one('y', e.y, e.insetSide)];
  // Rohová noha v poloze z pravidla vlastní polohu nemá.
  const own = (at: BarAt | undefined) => at && !(corner && at.d === undefined);
  const { x: _x, y: _y, ...rest } = bar;
  return { ...rest, ...(own(x) && x && { x }), ...(own(y) && y && { y }) };
}

/** Upraví nohu nebo lub `key`, nebo všechny téhož druhu. */
export function editBar(m: Model, c: Cabinet, key: string, all: boolean, e: BarEdit): TableParams {
  const t = c.table as TableParams;
  if (all) return barKind(key) === 'leg' ? editAllLegs(m, c, key, e) : editAllRails(t, e);
  const look: TableBar = {
    ...barAt(t, key),
    ...(e.profileId && { profileId: e.profileId }),
    ...(e.roll !== undefined && { roll: e.roll }),
  };
  return putBar(t, movedBar(m, c, barKind(key) === 'leg' ? shapeLeg(t, look, e) : look, e));
}

/** Vrátí nohu nebo lub (nebo všechny) do pravidla; přidané zůstanou na svém místě. */
export function autoBar(t: TableParams, key: string, all: boolean): TableParams {
  const kind = barKind(key);
  const mine = (k: string) => (all ? barKind(k) === kind : k === key);
  const plain = cleared(
    cleared(t, kind, ['profileId', 'roll', 'tilt', 'tip', 'typeId'], mine),
    kind,
    ['x', 'y'],
    (k) => mine(k) && !isAddedBar(t, k),
  );
  if (!all) return plain;
  const { legRoll, railRoll, railProfileId, legTilt, legTip, legTypeId, ...rest } = plain;
  return kind === 'leg'
    ? { ...rest, ...(railRoll !== undefined && { railRoll }), ...(railProfileId && { railProfileId }) }
    : {
        ...rest,
        ...(legRoll !== undefined && { legRoll }),
        ...(legTilt !== undefined && { legTilt }),
        ...(legTip !== undefined && { legTip }),
        ...(legTypeId && { legTypeId }),
      };
}

/** Stůl bez přidané nohy nebo lubu; dílec z pravidla si smazání pamatuje v `removed` skříně. */
export const dropBar = (t: TableParams, key: string): TableParams =>
  withBars(
    { ...t },
    (t.bars ?? []).filter((b) => b.key !== key),
  );
