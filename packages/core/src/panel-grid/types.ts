// Mřížka polí (základ 18): jeden mechanismus pro okno, dveře, později skleněný plášť a výplně zábradlí.
// Strom dělení: uzel je pole, nebo dělení na sloupce / řady. Mechanismus nezná okno – jen obdélník,
// dělení, pole a jejich otevírání.

/** Otevírání pole (ČSN EN 12519). */
export type Operation =
  | 'fixed' // pevné zasklení v rámu (bez křídla)
  | 'fixed-sash' // pevné křídlo
  | 'turn' // otvíravé
  | 'tilt' // sklopné (závěsy dole)
  | 'tilt-turn' // otvíravě-sklopné
  | 'top-hung' // vyklápěcí (závěsy nahoře)
  | 'pivot' // kyvné (vodorovná osa uprostřed)
  | 'pivot-top-hung' // výklopně-kyvné (střešní okno: vyklopí se ven, otočí se k mytí)
  | 'slide' // posuvné
  | 'lift-slide' // zdvižně-posuvné (HS portál)
  | 'door' // dveřní křídlo otvíravé
  | 'door-slide'; // dveřní křídlo posuvné

export const OPERATIONS: readonly Operation[] = [
  'fixed',
  'fixed-sash',
  'turn',
  'tilt',
  'tilt-turn',
  'top-hung',
  'pivot',
  'pivot-top-hung',
  'slide',
  'lift-slide',
  'door',
  'door-slide',
];

export const OPERATION_NAMES: Readonly<Record<Operation, string>> = {
  fixed: 'pevné',
  'fixed-sash': 'pevné křídlo',
  turn: 'otvíravé',
  tilt: 'sklopné',
  'tilt-turn': 'otvíravě-sklopné',
  'top-hung': 'vyklápěcí',
  pivot: 'kyvné',
  'pivot-top-hung': 'výklopně-kyvné',
  slide: 'posuvné',
  'lift-slide': 'zdvižně-posuvné',
  door: 'dveřní otvíravé',
  'door-slide': 'dveřní posuvné',
};

/** Má pole křídlo (rám křídla), nebo je sklo / výplň přímo v rámu? */
export const hasSash = (op: Operation): boolean => op !== 'fixed';

/** Otvírá se pole na stranu (otáčí se kolem svislé osy)? */
export const turnsSideways = (op: Operation): boolean => op === 'turn' || op === 'tilt-turn' || op === 'door';

/** Posouvá se pole? */
export const slides = (op: Operation): boolean =>
  op === 'slide' || op === 'lift-slide' || op === 'door-slide';

/** Závěsy (u posuvného směr posunu) při pohledu ze strany otvírání (ČSN EN 12519). */
export type Hinge = 'left' | 'right';

/** Výplň pole: sklo, plná (dveřní deska, panel), žádná. */
export type PanelFill = 'glass' | 'solid' | 'none';
export const PANEL_FILLS: readonly PanelFill[] = ['glass', 'solid', 'none'];

export interface GridPanel {
  readonly kind: 'panel';
  readonly op: Operation;
  readonly hinge: Hinge;
  readonly fill: PanelFill;
}

/** Směr dělení: sloupce zleva doprava, řady shora dolů. */
export type SplitDir = 'cols' | 'rows';

/** Pole libovolného druhu (okno: GridPanel; skříň: přihrádka) – mřížka zná jen `kind`. */
export interface AnyPanel {
  readonly kind: 'panel';
}

export interface GridSplit<P extends AnyPanel = GridPanel> {
  readonly kind: 'split';
  readonly dir: SplitDir;
  /** Velikost každého dílu v mm (osa k ose sloupku / příčky); null = zbytek rovným dílem. */
  readonly sizes: readonly (number | null)[];
  readonly children: readonly GridNode<P>[];
  /** Šířka sloupku / příčky (mm); null = jako rám, 0 = štulp (křídla se potkají bez sloupku). */
  readonly bar: number | null;
  /**
   * Zdvojená deska (nábytek, připomínka uživatele – 7): mezera mezi dvěma deskami dělení v mm; mezera
   * dělení je pak 2 × tloušťka rámu + double (bar se nebere). Chybí = jedna deska.
   */
  readonly double?: number;
}

export type GridNode<P extends AnyPanel = GridPanel> = P | GridSplit<P>;

/** Cesta k uzlu: indexy dětí od kořene ([] = kořen). */
export type GridPath = readonly number[];

/** Obdélník v rovině okna: x zleva doprava, z zdola nahoru (mm). */
export interface GridRect {
  readonly x0: number;
  readonly z0: number;
  readonly x1: number;
  readonly z1: number;
}

export const panel = (op: Operation, hinge: Hinge = 'left', fill: PanelFill = 'glass'): GridPanel => ({
  kind: 'panel',
  op,
  hinge,
  fill,
});

export const split = (
  dir: SplitDir,
  children: readonly GridNode[],
  sizes: readonly (number | null)[] = children.map(() => null),
  bar: number | null = null,
): GridSplit => ({ kind: 'split', dir, sizes, children, bar });
