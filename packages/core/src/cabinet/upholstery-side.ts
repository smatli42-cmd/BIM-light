// Strany desky pro čalounění (STAV-calouneni 2): které jdou, která je výchozí nebo volná a jak se zrcadlí.
import type { CabinetFitting } from './fittings.ts';
import { boardBox, cabinetBox } from './frame.ts';
import type { Board, Cabinet } from './types.ts';
import type { UpholsterySide } from './upholstery-types.ts';

/** Sklo a zrcadlo se nečalouní. */
export const hardFace = (b: Pick<Board, 'role'>): boolean => b.role === 'glass' || b.role === 'mirror';

/** Strany, na které jde čalounění dílce dát (široké plochy desky). */
export const sidesOf = (b: Pick<Board, 'orientation'>): readonly UpholsterySide[] =>
  b.orientation === 'flat'
    ? ['top', 'bottom']
    : b.orientation === 'front'
      ? ['front', 'back']
      : ['left', 'right'];

/** Strana čalounění: zadaná, jinak nahoře, vpředu a u boku dovnitř kusu. */
export function upholsterySide(c: Cabinet, b: Board, side: UpholsterySide | undefined): UpholsterySide {
  const sides = sidesOf(b);
  if (side && sides.includes(side)) return side;
  if (b.orientation !== 'side') return sides[0] as UpholsterySide;
  const [k, all] = [boardBox(b), cabinetBox(c)];
  return k.x + k.dx / 2 > all.x + all.dx / 2 ? 'left' : 'right';
}

/** Strana nového čalounění bez zadané strany: výchozí, a když už čalounění má, ta druhá; null = obě plné. */
export function freeUpholsterySide(c: Cabinet, b: Board): UpholsterySide | null {
  const own = (c.fittings ?? []).filter((f) => f.kind === 'upholstery' && f.host === b.id);
  const taken = new Set(own.map((f) => upholsterySide(c, b, f.side)));
  const first = upholsterySide(c, b, undefined);
  return [first, ...sidesOf(b)].find((k) => !taken.has(k)) ?? null;
}

const FLIP: Partial<Record<UpholsterySide, UpholsterySide>> = { left: 'right', right: 'left' };

/**
 * Čalounění v zrcadle: bok na druhou stranu, odsazení zleva a zprava se prohodí. Stranu bez zadání uloží jen tehdy,
 * když by výchozí po zrcadlení (`after`) vyšla jinak – příčka přesně v ose kusu.
 */
export function mirrorUpholstery(x: CabinetFitting, before: Cabinet, after: Cabinet): CabinetFitting {
  if (x.kind !== 'upholstery') return x;
  const [was, now] = [before, after].map((c) => c.boards.find((b) => b.id === x.host));
  const old = was ? upholsterySide(before, was, x.side) : x.side;
  const want = old && (FLIP[old] ?? old);
  const side = x.side || (now && upholsterySide(after, now, undefined) !== want) ? want : undefined;
  const { left, right, ...rest } = x.inset ?? {};
  const inset = { ...rest, ...(right && { left: right }), ...(left && { right: left }) };
  return { ...x, ...(side && { side }), ...(x.inset && { inset }) };
}
