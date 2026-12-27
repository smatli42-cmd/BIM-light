// Stav vložené kopie z knihovny nábytku (maketa docs/maketa-moje-atypy.md bod 7, A5b-2) a seznam kopií
// položky ve výkresu (panel Položka: Starší verze, Vybrat ve výkresu). Knihovna je mimo model: o položce
// stačí vědět verzi (chybí = v knihovně už není).
import type { AtypLibraryLink } from '../furniture/library-link.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { contentHash } from './content-hash.ts';

/** ok = shodná, newer = knihovna má novější verzi, edited = upraveno v projektu, both = obojí, gone = smazaná. */
export const LINK_STATES = ['ok', 'newer', 'edited', 'both', 'gone'] as const;
export type AtypLinkState = (typeof LINK_STATES)[number];

export interface AtypLinkInfo {
  readonly id: Id;
  readonly state: AtypLinkState;
  readonly link: AtypLibraryLink;
  /** Verze v knihovně (chybí u gone). */
  readonly libraryVersion?: number;
}

export function linkOf(m: Model, id: Id): AtypLibraryLink | undefined {
  return m.cabinets[id]?.library ?? m.furnitureAssemblies[id]?.library;
}

/** Je kopie upravená proti otisku z vložení? (Odkaz bez otisku = neupravená.) */
export function isEdited(m: Model, id: Id): boolean {
  const l = linkOf(m, id);
  return !!l?.hash && contentHash(m, id) !== l.hash;
}

/** Stav kopie `id` proti verzi položky v knihovně (undefined = položka v knihovně není). */
export function atypLinkState(m: Model, id: Id, libraryVersion: number | undefined): AtypLinkInfo | null {
  const link = linkOf(m, id);
  if (!link) return null;
  if (libraryVersion === undefined) return { id, state: 'gone', link };
  const newer = libraryVersion > link.version;
  const edited = isEdited(m, id);
  const state: AtypLinkState = newer && edited ? 'both' : newer ? 'newer' : edited ? 'edited' : 'ok';
  return { id, state, link, libraryVersion };
}

export interface AtypCopy {
  readonly id: Id;
  readonly mark: string;
  readonly version: number;
  readonly edited: boolean;
}

/** Kopie všech položek podle modelu: dlaždice knihovny se ptají při každém překreslení, model je neměnný. */
const COPIES = new WeakMap<Model, Map<string, readonly AtypCopy[]>>();

/** Kopie položky `itemId` ve výkresu (atypy a sestavy), podle označení. */
export function atypCopies(m: Model, itemId: string): readonly AtypCopy[] {
  const known = COPIES.get(m) ?? new Map<string, readonly AtypCopy[]>();
  COPIES.set(m, known);
  const out = known.get(itemId) ?? copiesOf(m, itemId);
  known.set(itemId, out);
  return out;
}

function copiesOf(m: Model, itemId: string): readonly AtypCopy[] {
  const all = [...Object.values(m.cabinets), ...Object.values(m.furnitureAssemblies)];
  return all
    .filter((x) => x.library?.itemId === itemId)
    .map((x) => ({ id: x.id, mark: x.mark, version: x.library?.version ?? 0, edited: isEdited(m, x.id) }))
    .sort((a, b) => a.mark.localeCompare(b.mark, 'cs', { numeric: true }));
}
