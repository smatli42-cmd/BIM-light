// Otevírání dvířek a druh pantu čela (types.ts, základ 33).

/** Otevírání dvířek při pohledu zepředu: závěs vlevo / vpravo, nahoře (výklop) nebo dole (sklopná dvířka). */
export type DoorHinge = 'left' | 'right' | 'top' | 'bottom';
export const DOOR_HINGES: readonly DoorHinge[] = ['left', 'right', 'top', 'bottom'];
export const HINGE_DOC = 'left / right = otvíravá, top = výklop nahoru, bottom = sklopná dolů';

/** Výklop nebo sklopná dvířka: závěs na vodorovné hraně; null = otvíravá. */
export const flapOf = (b: { readonly hinge?: DoorHinge | undefined }): 'top' | 'bottom' | null =>
  b.hinge === 'top' || b.hinge === 'bottom' ? b.hinge : null;

/** Závěs v zrcadle: levý ↔ pravý, nahoře a dole zůstane. */
export const mirroredHinge = (h: DoorHinge): DoorHinge =>
  h === 'left' ? 'right' : h === 'right' ? 'left' : h;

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
