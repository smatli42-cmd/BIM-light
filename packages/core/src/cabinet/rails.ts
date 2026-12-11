// Šatní tyč (připomínka uživatele 2026-12-11, E3 s kováním): kování přihrádky – oválná tyč 30 × 15 mm přes
// světlou šířku přihrádky, osa 60 mm pod horní deskou, uprostřed hloubky korpusu (zvyklost výrobců kování).
// Těleso (pohled, řez, 3D) a řádek kování (délka = světlost − 2 × 2 mm, 2 držáky).
import { boardBox, type LocalBox } from './frame.ts';
import { laidSpaces } from './spaces.ts';
import type { Cabinet } from './types.ts';

const RAIL_H = 30;
const RAIL_D = 15;
const BELOW_TOP = 60;
const GAP = 2;
/** Nejkratší tyč (mm); v užší nebo nízké přihrádce se tyč nekreslí ani nevykazuje. */
const MIN_RAIL = 100;

export interface CabinetRail {
  /** Klíč přihrádky (cesta spojená tečkou, kořen `r`). */
  readonly key: string;
  readonly length: number;
  readonly box: LocalBox;
}

/** Hloubka korpusu (od čela korpusu k zádům) podle desek korpusu. */
function bodyY(c: Cabinet): [number, number] | null {
  const ks = c.boards.filter((b) => b.role === 'carcass').map(boardBox);
  if (!ks.length) return null;
  return [Math.min(...ks.map((k) => k.y)), Math.max(...ks.map((k) => k.y + k.dy))];
}

/** Id šatní tyče ve výběru editoru (`rail:<přihrádka>`, připomínka uživatele 2026-12-11 / 10). */
export const RAIL_PREFIX = 'rail:';
export const isRailId = (id: string) => id.startsWith(RAIL_PREFIX);

/** Cesta přihrádky šatní tyče z id `rail:0.1` (kořen `rail:r`). */
export function railPath(id: string): number[] {
  const k = id.slice(RAIL_PREFIX.length);
  return k === 'r' ? [] : k.split('.').map(Number);
}

/** Kvádr tyče podle id (null = tyč už není). */
export const railBox = (c: Cabinet, id: string): LocalBox | null =>
  cabinetRails(c).find((r) => RAIL_PREFIX + r.key === id)?.box ?? null;

export function cabinetRails(c: Cabinet): CabinetRail[] {
  const y = bodyY(c);
  if (!y) return [];
  const yc = (y[0] + y[1]) / 2;
  return laidSpaces(c)
    .spaces.filter(
      (s) =>
        s.panel.rail && s.rect.x1 - s.rect.x0 - 2 * GAP >= MIN_RAIL && s.rect.z1 - s.rect.z0 >= RAIL_H * 2,
    )
    .map(({ path, rect: r }) => {
      const length = Math.round(r.x1 - r.x0 - 2 * GAP);
      const zc = Math.max(r.z1 - BELOW_TOP, r.z0 + RAIL_H / 2);
      return {
        key: path.join('.') || 'r',
        length,
        box: { x: r.x0 + GAP, y: yc - RAIL_D / 2, z: zc - RAIL_H / 2, dx: length, dy: RAIL_D, dz: RAIL_H },
      };
    });
}
