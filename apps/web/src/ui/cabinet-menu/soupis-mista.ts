// Zápis míst soupisu funkcí (soupis.test.tsx): kde v panelu nábytku má funkce tlačítko nebo pole.
import type { MenuTab } from '../../session/cabinet-menu.ts';
import type { NewPage, NewTab } from '../../session/new-furniture-pieces.ts';
import type { AsmPicked } from '../../testing/asm-rig.tsx';
import type { Picked } from '../../testing/menu-rig.tsx';

export interface Place {
  readonly kus?: 'stul';
  /** Přehled „Nový kus nábytku“ vedle půdorysu: záložka nebo stránka, která id ukáže. */
  readonly novy?: { readonly tab?: NewTab; readonly page?: NewPage };
  /** Panel editoru sestavy s vybranou věcí. */
  readonly sestava?: AsmPicked;
  readonly sel?: Picked;
  readonly tab?: MenuTab;
  readonly page?: string;
  /** Kliky, po kterých se pole objeví. */
  readonly po?: readonly string[];
  readonly ids: readonly string[];
}
export type Entry = Place | readonly Place[] | { readonly etapa: number } | 'mimo';

export const fn = (page: string, ...ids: string[]): Place => ({ page, ids: ids.map((i) => `cm-fn-${i}`) });
export const of = (sel: Picked, ...ids: string[]): Place => ({ sel, ids: ids.map((i) => `cm-fn-${i}`) });
export const page = (p: string, ...ids: string[]): Place => ({ page: p, ids });
export const set = (p: string | null, ...ids: string[]): Place => ({
  tab: 'nastavit',
  ...(p && { page: p }),
  ids,
});
export const props = (sel: Picked, ...ids: string[]): Place => ({ sel, tab: 'nastavit', ids });
export const stul = (p: Place): Place => ({ ...p, kus: 'stul' });
export const po = (kliky: readonly string[], p: Place): Place => ({ ...p, po: kliky });
export const novy = (tab: NewTab, ...ids: string[]): Place => ({
  novy: { tab },
  ids: ids.map((i) => `cm-new-${i}`),
});
export const novyPage = (p: NewPage, ...ids: string[]): Place => ({
  novy: { page: p },
  ids: ids.map((i) => `cm-new-${i}`),
});
export const etapa = (n: number) => ({ etapa: n });
