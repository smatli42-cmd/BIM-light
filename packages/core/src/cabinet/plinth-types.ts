// Data soklu skříně: druh soklu a nastavení nožek s lištou (navrh-nozky 3.1). Výpočty v legs.ts a corpus.ts.

/**
 * Sokl: zapuštěný (mezi boky, v líci korpusu), předsazený (líc s čely, přes celou šířku skříně) nebo na nožkách
 * (korpus na rektifikačních nožkách, soklová lišta na klipech 50 mm za lícem čel – navrh-nozky 3.1).
 */
export const PLINTH_STYLES = ['recessed', 'flush', 'legs'] as const;
export type PlinthStyle = (typeof PLINTH_STYLES)[number];

/** Nožky skříně na nožkách (navrh-nozky 3.1); chybějící pole = výchozí hodnota (LEG_DEFAULTS v legs.ts). */
export interface CorpusLegs {
  /** Řada nožek (jmenovitá výška z LEG_SERIES); chybí = podle výšky soklu. */
  readonly series?: number;
  /** Průměr válcové nožky (mm). */
  readonly diameter?: number;
  /** Počet nožek; chybí = podle šířky (4 / 5 / 6, vysoká skříň 4 / 6). */
  readonly count?: number;
  /** Zadní řada nožek; false = jen přední (skříň visí na stěně). */
  readonly back?: boolean;
  /** Osa nožky od líce korpusu, od zad a od boku (mm). */
  readonly front?: number;
  readonly rear?: number;
  readonly side?: number;
  /** Líc soklové lišty za lícem čel (mm). */
  readonly setback?: number;
  /** Tloušťka soklové lišty (mm); materiál a hrana z role sokl. */
  readonly thickness?: number;
  /** Počet klipů na lištu; chybí = 2, nad 1000 mm 3. */
  readonly clips?: number;
}
