// Otevírání dvířek a druh pantu čela (types.ts, základ 33).

/** Otevírání dvířek: závěs vlevo / vpravo při pohledu zepředu. */
export type DoorHinge = 'left' | 'right';
export const DOOR_HINGES: readonly DoorHinge[] = ['left', 'right'];

/**
 * Druh pantu čela (připomínka uživatele 2026-12-11 / 2): naložený = čelo zvenku přes bok korpusu (výchozí),
 * polonaložený = sousední čela sdílí příčku / bok a každé překrývá polovinu tloušťky, vložený = čelo uvnitř
 * korpusu mezi boky. Spára 3 mm zůstává.
 */
export type DoorOverlay = 'full' | 'half' | 'inset';
export const DOOR_OVERLAYS: readonly DoorOverlay[] = ['full', 'half', 'inset'];
export const OVERLAY_NAMES: Readonly<Record<DoorOverlay, string>> = {
  full: 'naložený',
  half: 'polonaložený',
  inset: 'vložený',
};
