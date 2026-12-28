// Stav vložené kopie a její aktualizace (maketa docs/maketa-moje-atypy.md body 7–9, A5b-2): rozhraní jen volá
// dotazy atypLibrary.linkState / diff / copies a příkazy atypLibrary.update / unlink / save.
import { assemblyPickIds, type AtypCopy, type AtypDiff, type AtypLinkInfo, type Id } from '@bim-light/core';
import { entryParam, libraryEntry, libraryRow } from './atyp-library.ts';
import type { Session } from './session.ts';

function ask<T>(s: Session, name: string, params: unknown): T | null {
  const q = s.editor.query(name, params);
  return q.ok ? (q.data as T) : null;
}

/** Stav kopie proti knihovně (null = kopie nemá odkaz). */
export function linkState(s: Session, id: Id): AtypLinkInfo | null {
  const info = ask<AtypLinkInfo>(s, 'atypLibrary.linkState', { id });
  if (!info) return null;
  const e = libraryEntry(s, info.link.itemId);
  return ask<AtypLinkInfo>(s, 'atypLibrary.linkState', { id, ...(e && { version: e.version }) });
}

/** Co se změní aktualizací kopie `id` na verzi z knihovny. */
export function linkDiff(s: Session, id: Id, itemId: string): AtypDiff | null {
  const entry = entryParam(s, itemId);
  return entry ? ask<AtypDiff>(s, 'atypLibrary.diff', { id, entry }) : null;
}

/** Kopie položky ve výkresu (označení, verze, upravená). */
export function linkCopies(s: Session, itemId: string): readonly AtypCopy[] {
  const row = libraryRow(s, itemId);
  // Tatáž položka může mít v projektu jiné id než v prohlížeči; starší podoba téhož id žádné kopie nemá.
  const ids =
    row?.key === row?.entry.id ? new Set([itemId, row?.projectId ?? itemId, row?.key ?? itemId]) : [];
  return [...ids].flatMap((id) => ask<readonly AtypCopy[]>(s, 'atypLibrary.copies', { itemId: id }) ?? []);
}

/** Aktualizuje kopie `ids` na verzi z knihovny jedním krokem Zpět. */
export function updateCopies(s: Session, ids: readonly Id[], itemId: string): boolean {
  const entry = entryParam(s, itemId);
  if (!entry || !ids.length) return (s.toast('Položka v knihovně už není.', 'bad'), false);
  const r = s.run('atypLibrary.update', { ids, entry });
  if (r.ok) s.toast(`Aktualizováno ${ids.length}× na verzi ${String(entry['version'])}.`, 'ok');
  return r.ok;
}

/** Odpojí kopii od knihovny (zůstane obyčejný kus). */
export function unlinkCopy(s: Session, id: Id): boolean {
  const r = s.run('atypLibrary.unlink', { id });
  if (r.ok) s.toast('Kopie odpojena od knihovny.', 'ok');
  return r.ok;
}

/** Vybere ve výkresu kopie položky (skříně i sestavy). */
export function selectCopies(s: Session, itemId: string) {
  const ids = linkCopies(s, itemId).map((c) => c.id);
  const m = s.model;
  // Sestava se vybírá svými kusy i společnými díly (jako klik na ni ve výkresu).
  const cabinetIds = ids.flatMap((i) => {
    const a = m.furnitureAssemblies[i];
    return a ? assemblyPickIds(m, a) : m.cabinets[i] ? [i] : [];
  });
  s.selection.setKinds({ cabinetIds });
  s.toast(ids.length ? `Vybráno ve výkresu: ${ids.length}×` : 'Ve výkresu žádná kopie není.');
}
