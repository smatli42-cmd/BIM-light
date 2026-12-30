// Kolečko a touchpad jedním převodem pro všechny plochy: zoom drží krok s tím, kolik uživatel posunul. Zoubek
// kolečka je jeden krok; touchpad posílá desítky drobných událostí a štípnutí dvěma prsty hlásí prohlížeč jako
// kolečko s Ctrl a malým posunem. Posun jen do strany nepřibližuje.

export interface WheelLike {
  readonly deltaY: number;
  readonly deltaMode?: number;
  readonly ctrlKey?: boolean;
}

/** Krok přiblížení jedním zoubkem kolečka. */
const STEP = 1.15;
/** Od tohoto posunu (px) jde o zoubek kolečka, menší je touchpad. */
const NOTCH = 50;
/** Řádek a stránka v px (prohlížeče, které posun nehlásí v bodech). */
const LINE = 34;
const PAGE = 400;

const pixels = (e: WheelLike) => e.deltaY * (e.deltaMode === 1 ? LINE : e.deltaMode === 2 ? PAGE : 1);
const pinch = (e: WheelLike, px: number) => !!e.ctrlKey && Math.abs(px) < NOTCH;

/** Násobek přiblížení půdorysu a řezu: plynule podle posunu. */
export function wheelZoomPlan(e: WheelLike): number {
  const px = pixels(e);
  return Math.exp(-px * (pinch(e, px) ? 0.01 : 0.0015));
}

/** Díl kroku −1 až 1 (kladný = přiblížit, krok vpřed): zoubek celý, drobný posun touchpadu poměrně. */
export function wheelPart(e: WheelLike): number {
  const px = pixels(e);
  return Math.abs(px) >= NOTCH ? -Math.sign(px) : -px / 100;
}

/** Násobek přiblížení ostatních ploch (výkres, editory, náhledy). */
export function wheelZoomStep(e: WheelLike): number {
  const px = pixels(e);
  return pinch(e, px) ? Math.exp(-px * 0.01) : STEP ** wheelPart(e);
}
