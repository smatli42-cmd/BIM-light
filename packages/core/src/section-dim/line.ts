// Čára, na kterou jde v řezu kóta (hranice vrstev, líc šikmé střechy), a meze pro její polohu a sklon.
import type { Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';

export interface SectionLayerLine {
  readonly elementId: Id;
  /** Pořadí hranice: u stěny od referenčního líce (1 = za první vrstvou), u desky a střechy shora (0 = horní líc). */
  readonly boundary: number;
  /** Výškový pás skladby stěny; chybí = stěna s jedním pásem a ostatní prvky. */
  readonly band?: number;
  /** Konce na výkrese (u, z): zleva doprava, svislá čára zdola nahoru. */
  readonly a: Vec2;
  readonly b: Vec2;
  /** Vzdálenost k vnějšímu líci prvku (mm kolmo k čáře); 0 = čára je líc. */
  readonly inset: number;
  /** Střecha: svislá výška čáry nad referenční rovinou – společný základ kótovacích čar řady. */
  readonly rise?: number;
  /** Střecha: rovina (hrana obrysu), ze které čára je. */
  readonly plane?: number;
  /** Líc střechy v pohledu nebo za rovinou řezu, neřezaný. */
  readonly seen?: true;
  /** Řez na hranici kreslí čáru vrstvy zvolenou ve skladbě (marked.ts). */
  readonly marked?: true;
}

/** Shoda polohy na výkrese (mm). */
export const NEAR = 0.5;
/** Sklon čáry (změna výšky na mm délky), od kterého je šikmá a ne vodorovná. */
export const SLOPED = 1e-3;

/** Výška čáry v místě u (i za jejím koncem). */
export const lineZ = (l: SectionLayerLine, u: number): number =>
  l.a.y + ((u - l.a.x) * (l.b.y - l.a.y)) / (l.b.x - l.a.x);
