// Místní úpravy zapamatované u stylu (nálezy z praxe 2026-12-30, schváleno 2026-12-31): přepnutí stylu úpravy
// pohledu odloží pod styl, ze kterého se odchází, a návrat na něj je vrátí. Platí pro půdorys, řez, 3D pohled
// i pohled místnosti. Odložené úpravy kresbu nemění, dokud se pohled na jejich styl nevrátí.
import type { Id } from '../ids/index.ts';
import type { GraphicView, ViewLocalOverrides } from './types.ts';

type Styled = Pick<GraphicView, 'styleId' | 'local' | 'localByStyle'> & { readonly locked?: boolean };
type ByStyle = Readonly<Record<Id, ViewLocalOverrides>>;

const filled = (v: unknown): boolean =>
  v !== undefined && (typeof v !== 'object' || Object.keys(v as object).length > 0);
/** Je v úpravách aspoň jedna? (Prázdná pole po vrácení jednotlivých úprav se nepočítají.) */
const hasLocal = (l: ViewLocalOverrides): boolean => Object.values(l).some(filled);

/** Pohled s odloženými úpravami `kept`; prázdné v datech nezůstanou. */
function withKept<T extends Styled>(v: T, kept: ByStyle): T {
  const { localByStyle: _old, ...rest } = v;
  const entries = Object.entries(kept).filter(([, l]) => hasLocal(l));
  return { ...rest, ...(entries.length && { localByStyle: Object.fromEntries(entries) }) } as T;
}

const without = (v: Styled, styleId: Id): ByStyle => {
  const { [styleId]: _drop, ...rest } = v.localByStyle ?? {};
  return rest;
};

/** Pohled bez místních úprav u aktivního stylu („Vrátit styl“); ostatní styly si své nechají. */
export const withoutLocal = <T extends Styled>(v: T): T =>
  withKept({ ...v, local: {} }, without(v, v.styleId));

/** Pohled přesně podle stylu: bez místních úprav, filtru rekonstrukce i vlastní kombinace vrstev („Vrátit styl“, zámek). */
export function likeStyle<T extends Styled & Pick<GraphicView, 'phaseFilterId' | 'layerCombinationId'>>(
  v: T,
): T {
  const own = v.layerCombinationId ? { layerCombinationId: null } : {};
  return { ...withoutLocal(v), phaseFilterId: null, ...own };
}

/** Odemčený pohled: úpravy odložené po dobu zámku u aktivního stylu znovu platí. */
export function unlocked<T extends Styled>(v: T): T {
  const back = v.localByStyle?.[v.styleId];
  return back && !hasLocal(v.local) ? withKept({ ...v, local: back }, without(v, v.styleId)) : v;
}

/**
 * Pohled přepnutý na styl. Stejný styl znovu = zrušit úpravy u něj. Zamčený pohled sleduje styl přesně: úpravy
 * odložené u stylu si jen pamatuje a vrátí je až odemčení.
 */
export function withStyle<T extends Styled>(v: T, styleId: Id): T {
  if (v.styleId === styleId) return withoutLocal(v);
  const kept = hasLocal(v.local) ? { ...v.localByStyle, [v.styleId]: v.local } : (v.localByStyle ?? {});
  const next = withKept({ ...v, styleId, local: {} }, kept);
  return v.locked ? next : unlocked(next);
}

/** Pohled na jiném stylu i se svými platnými úpravami; mají přednost před odloženými u toho stylu. */
export function carriedTo<T extends Styled>(v: T, styleId: Id): T {
  const next = { ...v, styleId };
  if (hasLocal(v.local)) return withKept(next, without(v, styleId));
  return v.locked ? next : unlocked(next);
}

/** Styl `gone` zaniká: pohledy na něm přejdou na `to` i s úpravami, úpravy odložené u zaniklého odpadnou. */
export function withoutStyle<T extends Styled>(v: T, gone: Id, to: Id): T {
  const next = v.styleId === gone ? carriedTo(v, to) : v;
  return next.localByStyle?.[gone] ? withKept(next, without(next, gone)) : next;
}

/** Úpravy pohledu: platné i odložené u jiných stylů. */
export const allLocals = (v: Styled): ViewLocalOverrides[] => [
  v.local,
  ...Object.values(v.localByStyle ?? {}),
];

/** Změna všech úprav pohledu, platných i odložených. */
export function mapLocals<T extends Styled>(v: T, fn: (l: ViewLocalOverrides) => ViewLocalOverrides): T {
  const next = { ...v, local: fn(v.local) };
  if (!v.localByStyle) return next;
  return withKept(next, Object.fromEntries(Object.entries(v.localByStyle).map(([id, l]) => [id, fn(l)])));
}
