// Styl rohu L (hlášení uživatele 2026-11-29, Ardit „Napojení“, princip Archicadu): styl rozhoduje jen o
// setkání nosných vrstev (a vrstev se stejnou prioritou), ostatní vrstvy dál podle priorit spojování.
// Pokos: nosné vrstvy obou stěn mají stejnou prioritu (pokos úhlopříčkou). Na tupo: nosná vrstva průběžné
// stěny má přednost a dojede jen na vnější líc nosné vrstvy druhé stěny (zateplení a omítka pak obejdou roh
// souvisle); při shodě priorit ostatních vrstev vyhraje průběžná stěna.
import type { WallConnection } from '../relation/types.ts';
import type { Arm, FrameLayer } from './frame.ts';

export type CornerStyle = { readonly kind: 'miter' } | { readonly kind: 'butt'; readonly through: 0 | 1 };

/** Styl rohu z uloženého vztahu (null = automaticky). */
export function cornerStyleOf(conn: WallConnection | undefined, a: Arm, b: Arm): CornerStyle | null {
  if (!conn?.joinStyle) return null;
  if (conn.joinStyle === 'miter') return { kind: 'miter' };
  const through = conn.throughWallId ?? conn.relating.wallId;
  if (through === a.wall.id) return { kind: 'butt', through: 0 };
  if (through === b.wall.id) return { kind: 'butt', through: 1 };
  return null;
}

const corePrio = (arms: readonly Arm[]) =>
  Math.max(0, ...arms.flatMap((a) => a.layers.filter((l) => l.core).map((l) => l.prio)));

const withPrio = (a: Arm, f: (l: FrameLayer) => number): Arm => ({
  ...a,
  layers: a.layers.map((l) => ({ ...l, prio: f(l) })),
});

/**
 * Ramena s prioritami upravenými podle stylu. `capped` = strana, jejíž nosné vrstvy se zastaví na vnějším
 * líci nosné vrstvy druhé stěny (průběžná stěna při Na tupo).
 */
export function styledArms(
  a: Arm,
  b: Arm,
  style: CornerStyle | null,
): { arms: [Arm, Arm]; capped: 0 | 1 | null } {
  if (!style) return { arms: [a, b], capped: null };
  const top = corePrio([a, b]);
  if (style.kind === 'miter') {
    const f = (l: FrameLayer) => (l.core ? top : l.prio);
    return { arms: [withPrio(a, f), withPrio(b, f)], capped: null };
  }
  const win = (l: FrameLayer) => (l.core ? top + 0.5 : l.prio + 0.25);
  const lose = (l: FrameLayer) => (l.core ? top : l.prio);
  return style.through === 0
    ? { arms: [withPrio(a, win), withPrio(b, lose)], capped: 0 }
    : { arms: [withPrio(a, lose), withPrio(b, win)], capped: 1 };
}
