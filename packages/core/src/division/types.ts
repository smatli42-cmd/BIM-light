// Dělení ploch povrchů (návrh `docs/navrh-deleni-ploch.md` 3.4, základ 14 – logické odkazy): na ploše
// (líc stěny, později podlaha a strop) leží dělicí čáry; buňky mezi čarami a hranicemi zón počítá jádro;
// díl = sousední buňky sloučené dohromady s vlastním typem úpravy, počátkem spárořezu a křížkem.
// Ukládají se jen čáry a díly s podpisy buněk, nikdy mnohoúhelníky (základ 4).
import type { Id } from '../ids/index.ts';

/**
 * Poloha čáry: svislá od začátku / konce líce (`start` / `end`), vodorovná nad čistou podlahou / pod
 * stropem (`floor` / `ceiling`); d v mm. Prodloužení stěny tak čáru v koutě nechá v koutě.
 */
export interface DividerAt {
  readonly from: 'start' | 'end' | 'floor' | 'ceiling';
  readonly d: number;
}

/**
 * Konec čáry: `edge` = okraj plochy, `zone:<i>` = horní hranice zóny i, jinak id jiné čáry (kolmé).
 * U svislé čáry [spodní, horní], u vodorovné [levý, pravý].
 */
export type DividerEnd = string;

/** Dělicí čára (D1 svislá / vodorovná; šikmá `free` až v etapě D2). */
export interface Divider {
  /** Trvalé id v rámci plochy (`d1`, `d2`…). */
  readonly id: string;
  /** Úsek líce (líc přerušený jinou stěnou má víc úseků); výchozí 0. */
  readonly run?: number;
  readonly dir: 'v' | 'h';
  readonly at: DividerAt;
  readonly ends: readonly [DividerEnd, DividerEnd];
}

/**
 * Díl: buňky s podpisy `cells` (např. `d1+ d2- z0+` = vpravo od d1, vlevo od d2, nad hranicí zóny 0).
 * Buňka patří dílu, když leží na všech stranách podpisu; pozdější díl v seznamu má přednost.
 */
export interface DivisionPart {
  /** Id dílu v rámci plochy (`p1`, `p2`…) – klíč počátku spárořezu `wallId:strana#p1`. */
  readonly id: string;
  readonly typeId: Id | null;
  readonly run?: number;
  readonly cells: readonly string[];
}

/** Dělení jedné plochy: čáry a díly. */
export interface SurfaceDivision {
  readonly dividers: readonly Divider[];
  readonly parts: readonly DivisionPart[];
}

/** Klíč plochy dělení: `wallId:strana`, později `floor` / `ceiling` (etapa D3). */
export type DivisionKey = string;

export const EMPTY_DIVISION: SurfaceDivision = { dividers: [], parts: [] };
