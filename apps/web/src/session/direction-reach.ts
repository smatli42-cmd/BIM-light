// Dosah přitažení směru v bodech obrazovky (standard ručního kreslení 2.2). Jedna hodnota
// pro všechny plochy: půdorys, situaci, papír, řez i výkres obkladu.
import type { TypedInput } from './ui-state.ts';

/** Body obrazovky: jako začátek tahu (DRAG_PX), takže každý tah napříč hranou roh opravdu posune. */
export const DIRECTION_PX = 4;

/**
 * Dosah v mm plochy (`mmPerPx` = kolik mm je jeden bod obrazovky); undefined = rozhoduje jen úhel do 4°. Při psaní
 * míry taky: délku určuje číslo, myš ukazuje jen zhruba směr a čára by jinak vyšla o zlomek stupně šikmo.
 */
export function directionReach(typed: TypedInput | undefined, mmPerPx: number): number | undefined {
  const writing = !!typed && (typed.len !== '' || typed.ang !== '');
  return writing ? undefined : DIRECTION_PX * mmPerPx;
}
