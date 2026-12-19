// Sestava nábytku (A5, navrh-atyp-nabytek-2 3.11, Rozhodl Code 11–12): kuchyňská linka nebo pracovní místo
// (stůl + kontejner + paravan) z atypů. IFC IfcElementAssembly. Sestava nemá vlastní polohu – posun a otočení
// jsou posun a otočení členů (Rozhodl Code A5-1, základ 4). Společné díly (horní krycí deska) jsou pracovní
// desky s `assemblyId` – obrys se počítá z členů jako u pracovní desky. Vše v mm, čistá JSON data.
import type { Id } from '../ids/index.ts';
import type { Status, VariantRef } from '../model/types.ts';

export interface FurnitureAssembly {
  readonly id: Id;
  readonly ifcClass: 'IfcElementAssembly';
  readonly category: 'furniture';
  readonly discipline: string;
  readonly status: Status;
  readonly variant: VariantRef;
  readonly storeyId: Id;
  /** Označení z řady atypů (A10); členové dostanou podřízené A10.1, A10.2… */
  readonly mark: string;
  readonly name: string;
  /** Členové – atypy (skříně, stoly, paravany); pořadí označení se počítá z polohy. */
  readonly memberIds: readonly Id[];
  /** Pohledy výkresu atypu sestavy (příkaz assembly.createDrawingViews). */
  readonly drawing?: AssemblyDrawingRefs;
}

export interface AssemblyDrawingRefs {
  readonly planViewId?: Id;
  readonly frontId?: Id;
  /** Řez každým členem: id člena → id řezu. */
  readonly sectionIds?: Readonly<Record<Id, Id>>;
  readonly legendId?: Id;
}

/** Druhy společných dílů (zatím horní krycí deska; sokl, krycí bok a záda později). */
export type SharedPartKind = 'topCover';

export const SHARED_PART_NAMES: Readonly<Record<SharedPartKind, string>> = {
  topCover: 'Horní krycí deska',
};

/** Výchozí tloušťka horní krycí desky (LTD 18 mm). */
export const TOP_COVER_THICKNESS = 18;
