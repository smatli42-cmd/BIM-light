// Dělení ploch povrchů (návrh `docs/navrh-deleni-ploch.md` 3.4, základ 14 – logické odkazy): na ploše
// (líc stěny, později podlaha a strop) leží dělicí čáry; buňky mezi čarami a hranicemi zón počítá jádro;
// díl = sousední buňky sloučené dohromady s vlastním typem úpravy, počátkem spárořezu a křížkem.
// Ukládají se jen čáry a díly s podpisy buněk, nikdy mnohoúhelníky (základ 4).
import type { Id } from '../ids/index.ts';

/**
 * Poloha čáry: svislá od začátku / konce líce (`start` / `end`), vodorovná nad čistou podlahou / pod
 * stropem (`floor` / `ceiling`); d v mm. Prodloužení stěny tak čáru v koutě nechá v koutě. Etapa D2:
 * svislá i od otvoru (`opening:<id>:left|right|axis` – levé / pravé ostění, osa), vodorovná od parapetu
 * nebo nadpraží (`sill:<id>` / `head:<id>`); d od otvoru může být záporné (doleva / dolů).
 */
export interface DividerAt {
  readonly from: DividerFrom;
  readonly d: number;
}

/** Odkud se měří poloha čáry (viz DividerAt). */
export type DividerFrom =
  | 'start'
  | 'end'
  | 'floor'
  | 'ceiling'
  | `opening:${string}:${'left' | 'right' | 'axis'}`
  | `sill:${string}`
  | `head:${string}`;

/** Bod šikmé čáry: vodorovná poloha `u` (vazba svislé čáry) a výška `v` (vazba vodorovné čáry). */
export interface FreePoint {
  readonly u: DividerAt;
  readonly v: DividerAt;
}

/**
 * Konec čáry: `edge` = okraj plochy, `zone:<i>` = horní hranice zóny i, jinak id jiné čáry (různoběžné).
 * U svislé čáry [spodní, horní], u vodorovné a šikmé [levý, pravý].
 */
export type DividerEnd = string;

/** Dělicí čára: svislá `v`, vodorovná `h`, šikmá `free` (etapa D2 – podkroví, schodiště). */
export interface Divider {
  /** Trvalé id v rámci plochy (`d1`, `d2`…). */
  readonly id: string;
  /** Úsek líce (líc přerušený jinou stěnou má víc úseků); výchozí 0. */
  readonly run?: number;
  readonly dir: DividerDir;
  /** Poloha svislé / vodorovné čáry; u šikmé = vodorovná vazba prvního bodu (`pts[0].u`). */
  readonly at: DividerAt;
  /** Šikmá čára: přímka dvěma body; úsečku z ní vymezí konce `ends` (jako u svislé a vodorovné). */
  readonly pts?: readonly [FreePoint, FreePoint];
  /** Konce: u svislé [spodní, horní], u vodorovné a šikmé [levý, pravý]. */
  readonly ends: readonly [DividerEnd, DividerEnd];
}

export type DividerDir = 'v' | 'h' | 'free';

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
