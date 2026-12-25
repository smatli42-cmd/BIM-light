// Šatní tyče přihrádky (připomínka uživatele 2026-12-11, atyp A2 – navrh-atyp-nabytek-2 3.7, Rozhodl Code 6):
// přihrádka nese seznam tyčí. Pevná = oválná tyč 30 × 15 mm přes světlou šířku přihrádky, osa ve výšce `z`
// od spodku skříně (chybí = 60 mm pod horní deskou), uprostřed hloubky korpusu. Výsuvná = kování kolmo
// k čelu pod horní deskou přihrádky, délka podle hloubky korpusu po 50 mm (250–550); víc výsuvných se rozdělí
// rovnoměrně po šířce. Tady rozměry a poloha (výběr, tah, kóty); skutečný tvar rail-shape.ts (pohled, řez, 3D) a řádek kování (pevná: délka + 2 držáky, výsuvná: délka).
import { boardBox, type LocalBox } from './frame.ts';
import { roleThickness } from './roles.ts';
import { laidSpaces } from './spaces.ts';
import type { Cabinet } from './types.ts';

export type RailKind = 'fixed' | 'pullout';
export const RAIL_KINDS: readonly RailKind[] = ['fixed', 'pullout'];
export const RAIL_KIND_NAMES: Readonly<Record<RailKind, string>> = { fixed: 'pevná', pullout: 'výsuvná' };

/** Šatní tyč přihrádky (uloženo v `CabinetSpace.rails`). */
export interface SpaceRail {
  /** Id v rámci přihrádky (t1, t2…). */
  readonly id: string;
  readonly kind: RailKind;
  /** Pevná tyč: výška osy od spodku skříně (mm); chybí = 60 mm pod horní deskou přihrádky. */
  readonly z?: number;
  /** Vlastní profil pevné tyče z knihovny (atyp A3a, Rozhodl Code A3a-3); chybí = ovál 30 × 15. */
  readonly profile?: HangerProfile;
}

/**
 * Profil tyče: odkaz na profil projektu a kopie jeho jména a rozměru (základ 21 – kopie s odkazem); úprava
 * profilu (profile.update) kopii přepíše ve všech skříních. Šířka profilu = hloubka tyče, výška = výška.
 */
export interface HangerProfile {
  readonly id: string;
  readonly name: string;
  readonly width: number;
  readonly height: number;
}

export const RAIL_H = 30;
export const RAIL_D = 15;
export const BELOW_TOP = 60;
export const RAIL_GAP = 2;
/** Nejkratší tyč (mm); v užší nebo nízké přihrádce se tyč nekreslí ani nevykazuje. */
const MIN_RAIL = 100;
/** Výsuvná tyč: průřez kování, délky po 50 mm a vůle od dvířek (závěsy, ramínka). */
export const PULL_W = 40;
const PULL_H = 50;
export const PULL_STEP = 50;
export const PULL_MIN = 250;
export const PULL_MAX = 550;
const PULL_CLEAR = 100;

export interface CabinetRail {
  /** Id ve výběru editoru: `rail:<přihrádka>:<tyč>`. */
  readonly id: string;
  /** Klíč přihrádky (cesta spojená tečkou, kořen `r`). */
  readonly key: string;
  readonly railId: string;
  readonly kind: RailKind;
  readonly length: number;
  /** Výška osy od spodku skříně (mm). */
  readonly z: number;
  readonly box: LocalBox;
  /** Výška přihrádky (dno, strop): držák ji nepřesáhne. */
  readonly room: readonly [number, number];
  readonly profile?: HangerProfile;
}

/** Hloubka korpusu (od čela korpusu k zádům) podle desek korpusu. */
function bodyY(c: Cabinet): [number, number] | null {
  const ks = c.boards.filter((b) => b.role === 'carcass').map(boardBox);
  if (!ks.length) return null;
  return [Math.min(...ks.map((k) => k.y)), Math.max(...ks.map((k) => k.y + k.dy))];
}

/** Délka výsuvné tyče podle hloubky korpusu (po 50 mm, 250–550); null = nevejde se. */
export function pulloutLength(depth: number): number | null {
  const l = Math.min(PULL_MAX, Math.floor((depth - PULL_CLEAR) / PULL_STEP) * PULL_STEP);
  return l >= PULL_MIN ? l : null;
}

/** Id šatní tyče ve výběru editoru (`rail:<přihrádka>:<tyč>`, připomínka uživatele 2026-12-11 / 10). */
export const RAIL_PREFIX = 'rail:';
export const isRailId = (id: string) => id.startsWith(RAIL_PREFIX);
export const railSelId = (key: string, railId: string) => `${RAIL_PREFIX}${key}:${railId}`;

/** Přihrádka a tyč z id `rail:0.1:t2` (kořen `rail:r:t1`). */
export function railRef(id: string): { path: number[]; railId: string } {
  const [k = 'r', railId = ''] = id.slice(RAIL_PREFIX.length).split(':');
  return { path: k === 'r' ? [] : k.split('.').map(Number), railId };
}

/** Cesta přihrádky šatní tyče z id. */
export const railPath = (id: string): number[] => railRef(id).path;

/** Tyč podle id (null = tyč už není). */
export const railOf = (c: Cabinet, id: string): CabinetRail | null =>
  cabinetRails(c).find((r) => r.id === id) ?? null;

/** Kvádr tyče podle id (null = tyč už není). */
export const railBox = (c: Cabinet, id: string): LocalBox | null => railOf(c, id)?.box ?? null;

type Rect = { x0: number; x1: number; z0: number; z1: number };

function fixedRail(r: Rect, yc: number, z: number | undefined, p: HangerProfile | undefined) {
  const length = Math.round(r.x1 - r.x0 - 2 * RAIL_GAP);
  // Profil bez tvaru (prázdný kreslený) = výchozí ovál, ať tyč nezmizí.
  const [d, h] = p && p.width > 0 && p.height > 0 ? [p.width, p.height] : [RAIL_D, RAIL_H];
  if (length < MIN_RAIL || r.z1 - r.z0 < h * 2) return null;
  const zc = Math.min(Math.max(z ?? r.z1 - BELOW_TOP, r.z0 + h / 2), r.z1 - h / 2);
  const box = { x: r.x0 + RAIL_GAP, y: yc - d / 2, z: zc - h / 2, dx: length, dy: d, dz: h };
  return { length, z: zc, box };
}

function pulloutRail(r: Rect, y: [number, number], i: number, n: number) {
  const length = pulloutLength(y[1] - y[0]);
  if (!length || r.x1 - r.x0 < PULL_W + 2 * RAIL_GAP || r.z1 - r.z0 < PULL_H * 2) return null;
  const xc = r.x0 + ((r.x1 - r.x0) * (i + 1)) / (n + 1);
  const box = { x: xc - PULL_W / 2, y: y[1] - length, z: r.z1 - PULL_H, dx: PULL_W, dy: length, dz: PULL_H };
  return { length, z: r.z1 - PULL_H / 2, box };
}

export function cabinetRails(c: Cabinet): CabinetRail[] {
  const y = bodyY(c);
  if (!y) return [];
  const yc = (y[0] + y[1]) / 2;
  const inner: [number, number] = [y[0], y[1] - roleThickness(c.roles, 'back')];
  return laidSpaces(c).spaces.flatMap(({ path, rect: r, panel }) => {
    const key = path.join('.') || 'r';
    const pulls = (panel.rails ?? []).filter((x) => x.kind === 'pullout');
    return (panel.rails ?? []).flatMap((t) => {
      const g =
        t.kind === 'fixed'
          ? fixedRail(r, yc, t.z, t.profile)
          : pulloutRail(r, inner, pulls.indexOf(t), pulls.length);
      const profile = t.kind === 'fixed' && t.profile ? { profile: t.profile } : {};
      const room = [r.z0, r.z1] as const;
      return g ? [{ id: railSelId(key, t.id), key, railId: t.id, kind: t.kind, ...g, room, ...profile }] : [];
    });
  });
}

/** Další volné id tyče v přihrádce (t1, t2…). */
export const nextRailId = (rails: readonly Pick<SpaceRail, 'id'>[]) =>
  `t${Math.max(0, ...rails.map((r) => Number(r.id.replace(/^t/, '')) || 0)) + 1}`;
