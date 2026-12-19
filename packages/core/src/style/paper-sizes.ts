// Velikosti textů a značek na papíře (základ 29) – oddělené z `types.ts` kvůli velikosti souboru (základ 33).
/** Velikosti textů a značek na papíře v mm (základ 29), stejné ve všech měřítcích. */
export interface PaperSizes {
  readonly dimensionText: number;
  readonly labelText: number;
  /** Délka šikmé čárky na konci kóty. */
  readonly dimensionTick: number;
  /** Mezera mezi kótovací čarou a číslem. */
  readonly dimensionTextGap: number;
  /** Mezera mezi prvkem a odkazovou čarou. */
  readonly extensionGap: number;
  /** Přesah odkazové čáry za kótovací čáru. */
  readonly extensionOvershoot: number;
  /** Razítko místnosti: výška čísla, výška ostatních řádků (ČSN 01 3420) a řádkování (× výška textu). */
  readonly roomNumberText: number;
  readonly roomText: number;
  readonly roomLineSpacing: number;
  /** Výška trojúhelníku výškové kóty (ČSN 01 3420: 2,5–3,5 mm, 1:50 obvykle 2,5); chybí = výška popisu. */
  readonly levelMark?: number;
  /** Výška textu výškové kóty (drobný, jako popis místnosti, vzor Arditu); chybí = výška popisu. */
  readonly levelText?: number;
  /** Výška textu značky úrovně podlaží v řezu (dva řádky název / výška, ČSN 01 3420); chybí = výška popisu. */
  readonly storeyLevelText?: number;
  /** Velikost elektro značky (Ardit 4 mm) a výška popisků označení a výšky; chybí = 4 a 2 mm. */
  readonly electroSymbol?: number;
  readonly electroText?: number;
  /** Velikost křížku počátku spárořezu ve výkresu obkladu; chybí = 4 mm. */
  readonly tileOriginMark?: number;
  /** Rozpiska úprav pod výkresem obkladu: velikost čtverečku vzorku a mezera mezi řádky; chybí = 8 a 2 mm. */
  readonly legendSwatch?: number;
  readonly legendRowGap?: number;
}

/** Všechny klíče velikostí na papíře (schéma balíčku zobrazení, příkaz display.setPaperSizes). */
export const PAPER_SIZE_KEYS = [
  'dimensionText',
  'labelText',
  'dimensionTick',
  'dimensionTextGap',
  'extensionGap',
  'extensionOvershoot',
  'roomNumberText',
  'roomText',
  'roomLineSpacing',
  'levelMark',
  'levelText',
  'storeyLevelText',
  'electroSymbol',
  'electroText',
  'tileOriginMark',
  'legendSwatch',
  'legendRowGap',
] as const satisfies readonly (keyof PaperSizes)[];
