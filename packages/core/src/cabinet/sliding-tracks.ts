// Pojezdy posuvných dveří jako tělesa (připomínka uživatele 2026-12-18 „dveře fungují, jenom jim chybí
// pojezdy“, Rozhodl Code STAV-nabytek-atyp „Posuvné dveře“ 9): spodní kolejnice v pásu pod křídly (10 mm)
// a horní profil v pásu nad nimi (30 mm), oba přes šířku otvoru a v hloubce zóny kolejí (okraj 5 mm
// + na kolej tloušťka čela + 12 mm). Nosná je podle montáže spodní, nebo horní; druhá vede. Tělesa kování
// (3D, řez, pohled) s klíčem `track:bottom` / `track:top`; ve výpisu kování jsou jako dva řádky „track“.
import type { LocalBox } from './frame.ts';
import { roleThickness } from './roles.ts';
import { BOTTOM_GAP, isSlideWing, slideOpening, slideZone, TOP_GAP } from './sliding.ts';
import type { Cabinet } from './types.ts';

export const TRACK_PREFIX = 'track:';
export const isTrackId = (id: string) => id.startsWith(TRACK_PREFIX);

export interface SlidingTrack {
  /** Klíč tělesa: `track:bottom` / `track:top`. */
  readonly id: string;
  readonly where: 'bottom' | 'top';
  /** Nosná kolejnice (nese vozíky); jinak vodicí profil. */
  readonly carrier: boolean;
  /** Kvádr v lokální soustavě skříně (y od čela skříně). */
  readonly box: LocalBox;
}

/** Spodní a horní pojezd posuvných dveří skříně; bez křídel (vadné rozměry, bez posuvných dveří) []. */
export function slidingTracks(c: Pick<Cabinet, 'corpus' | 'roles' | 'sliding' | 'boards'>): SlidingTrack[] {
  const sl = c.sliding;
  const p = c.corpus;
  if (!sl || !p || !c.boards.some(isSlideWing)) return [];
  const o = slideOpening(p, roleThickness(c.roles, 'carcass'), sl);
  const dy = slideZone(sl, roleThickness(c.roles, 'door'));
  const at = (z: number, dz: number): LocalBox => ({ x: o.x0, y: 0, z, dx: o.width, dy, dz });
  return [
    {
      id: `${TRACK_PREFIX}bottom`,
      where: 'bottom',
      carrier: sl.carrier === 'bottom',
      box: at(o.z0 - BOTTOM_GAP, BOTTOM_GAP),
    },
    {
      id: `${TRACK_PREFIX}top`,
      where: 'top',
      carrier: sl.carrier === 'top',
      box: at(o.z0 + o.height, TOP_GAP),
    },
  ];
}
