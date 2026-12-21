// Odkaz atypu nebo sestavy na položku knihovny Moje atypy (navrh-atyp-nabytek-2 3.13, A5b Rozhodl Code 4):
// info box ukáže „Z knihovny: název (verze N)“ a pozná novější verzi; kopie odkaz nese dál, rozpuštění sestavy
// ho zahodí (Rozhodl Code 5). Čistá data v mm světě bez geometrie.
export interface AtypLibraryLink {
  /** Trvalé id položky v knihovně. */
  readonly itemId: string;
  /** Verze položky, ze které atyp nebo sestava vznikla. */
  readonly version: number;
  /** Název položky v době vložení (zobrazení, když položka v knihovně už není). */
  readonly name: string;
  /** Otisk obsahu při vložení / aktualizaci / uložení (A5b-2, maketa bod 9); jiný otisk = upraveno v projektu. */
  readonly hash?: string;
}

/** Kopie položky ve výkresu (odznak „ve výkresu N×“, panel Položka; maketa Moje atypy body 1, 5). */
export function atypUsage(
  m: {
    readonly cabinets: Readonly<Record<string, { readonly library?: AtypLibraryLink }>>;
    readonly furnitureAssemblies?: Readonly<Record<string, { readonly library?: AtypLibraryLink }>>;
  },
  itemId: string,
): number {
  const all = [...Object.values(m.cabinets), ...Object.values(m.furnitureAssemblies ?? {})];
  return all.filter((x) => x.library?.itemId === itemId).length;
}
