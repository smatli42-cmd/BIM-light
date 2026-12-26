// Kde na svislé desce leží zrcadlo nebo polička (cabinet.addAccessory): tentýž výpočet má příkaz i náhled pod kurzorem.
// Bez polohy zrcadlo na střed plochy (nejvýš 400 × 1 000 mm), polička přes celou šířku 300 mm pod horní hranou.
import { alongAxis, fittingPlace } from './fitting-side.ts';
import type { LocalBox } from './frame.ts';
import type { Board, Cabinet } from './types.ts';
import type { UpholsterySide } from './upholstery-types.ts';

export const ACCESSORY_KINDS = ['mirror', 'shelf'] as const;
export type AccessoryKind = (typeof ACCESSORY_KINDS)[number];

export interface AccessorySpec {
  readonly kind: AccessoryKind;
  readonly side?: UpholsterySide;
  readonly width?: number;
  readonly height?: number;
  readonly depth?: number;
  /** Levý okraj podél desky v soustavě skříně (na boku a příčce přední); chybí = na střed. */
  readonly x?: number;
  readonly z?: number;
}

export const MIRROR_T = 4;
const SHELF_DEPTH = 250;

/** Rozměr zrcadla nebo poličky podél desky a na výšku. */
export function accessorySize(c: Cabinet, k: { dx: number; dz: number }, p: AccessorySpec) {
  return p.kind === 'mirror'
    ? {
        w: p.width ?? Math.min(400, Math.max(50, k.dx - 100)),
        h: p.height ?? Math.min(1000, Math.max(50, k.dz - 200)),
        d: MIRROR_T,
      }
    : { w: p.width ?? k.dx, h: c.roles.shelfFixed.thickness, d: p.depth ?? SHELF_DEPTH };
}

/** Kvádr zrcadla nebo poličky v soustavě skříně. */
export function accessoryBox(c: Cabinet, b: Board, p: AccessorySpec): LocalBox {
  const at = fittingPlace(c, b, { kind: 'hook', ...(p.side && { side: p.side }) });
  const k = at.box;
  const { w, h, d } = accessorySize(c, k, p);
  const z = p.kind === 'mirror' ? k.z + (k.dz - h) / 2 : k.z + (k.dz > 600 ? k.dz - 300 : k.dz / 2);
  const box = at.back({ x: k.x + (k.dx - w) / 2, y: k.y - d, z: p.z ?? z, dx: w, dy: d, dz: h });
  return p.x === undefined ? box : { ...box, [alongAxis(b)]: p.x };
}
