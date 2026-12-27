// Akce lišty ikon editoru skříně (připomínka uživatele 2026-12-11 / 6): působí na výběr – vybrané přihrádky
// (nic nevybráno = celá skříň) nebo vybrané dílce. Víc přihrádek = jeden krok Zpět (squash), vše příkazy
// z registru (cabinet.splitSpace / setSpace / mergeSpace / setSpaceSize / deleteBoards / setBoard).
import {
  isLegId,
  isPartPick,
  isRailId,
  isFittingId,
  itemKindOf,
  pickedItem,
  pickedProfilePart,
  FITTING_PREFIX,
  laidSpaces,
  nodeAt,
  spacesOf,
  type Cabinet,
  type GridPath,
} from '@bim-light/core';
import { pickBoard, pickedBoardsOf, pickedSpacesOf, pickSpaces } from '../../session/cabinet-board.ts';
import { deletePickedAutoDims } from '../../session/cabinet-auto-dims.ts';
import { deletePickedDim } from '../../session/cabinet-dim-tool.ts';
import { railsWith } from './rail-drag.ts';
import type { Session } from '../../session/session.ts';

/** Vybrané přihrádky; nic nevybráno (ani dílec) = celá skříň. */
function targets(c: Cabinet): GridPath[] {
  const sp = pickedSpacesOf(c.id);
  if (sp.length) return [...sp];
  return pickedBoardsOf(c.id).length ? [] : [[]];
}

/** Spustí příkaz pro každou přihrádku jako jeden krok Zpět. */
export function each(s: Session, label: string, paths: readonly GridPath[], run: (path: GridPath) => void) {
  const mark = s.editor.mark();
  for (const p of paths) run(p);
  if (paths.length > 1) s.editor.squash(mark, label);
  s.changed();
}

const leafOf = (c: Cabinet, path: GridPath) => nodeAt(spacesOf(c), path).kind === 'panel';

/** Přihrádky (listy) ve výběru: vybrané dělení = všechny jeho přihrádky; bez opakování. */
function leaves(c: Cabinet): GridPath[] {
  const under = (p: GridPath) => (q: GridPath) => p.every((v, i) => q[i] === v);
  const all = laidSpaces(c).spaces.map((x) => x.path);
  const out = targets(c).flatMap((p) => all.filter(under(p)));
  return out.filter((p, i) => out.findIndex((q) => q.join() === p.join()) === i);
}

/** Bez cest, které leží uvnitř jiné cesty seznamu, a bez opakování. */
export const outermost = (ps: readonly GridPath[]) =>
  ps.filter(
    (p, i) =>
      ps.findIndex((q) => q.join() === p.join()) === i &&
      !ps.some((q) => q.length < p.length && q.every((v, j) => p[j] === v)),
  );

export function setContent(s: Session, c: Cabinet, patch: Record<string, unknown>) {
  const paths = leaves(c);
  each(s, 'Obsah přihrádek', paths, (path) => s.run('cabinet.setSpace', { cabinetId: c.id, path, ...patch }));
}

/** Na co dekor z palety: auto = vybrané dílce, jinak celá skříň. */
export type PaintMode = 'auto' | 'fronts' | 'role' | 'cabinet';

/** Výběr je dílec, ne tyč, kování nebo nožka. */
export const isBoardId = (id: string) =>
  !isRailId(id) && !isFittingId(id) && !isLegId(id) && !itemKindOf(id) && !isPartPick(id);

/** Dekor z palety podle režimu; role = role prvního vybraného dílce (bez dílce jen hláška). */
export function paint(s: Session, c: Cabinet, decor: string, mode: PaintMode) {
  const boards = pickedBoardsOf(c.id).filter(isBoardId);
  const first = c.boards.find((b) => b.id === boards[0]);
  const p =
    mode === 'fronts'
      ? { target: 'fronts' }
      : mode === 'role'
        ? first
          ? { target: 'role', role: first.role }
          : null
        : mode === 'auto' && boards.length
          ? { target: 'boards', boardIds: [...boards] }
          : { target: 'cabinet' };
  if (!p) return s.toast('Režim Role: nejdřív vyber dílec, jehož roli chceš přebarvit');
  s.run('cabinet.paint', { cabinetId: c.id, decor, ...p });
}

/** Dvě a víc vybraných přihrádek: sloučí se jen ony, výsledek zůstane vybraný. */
function mergePicked(s: Session, c: Cabinet, paths: readonly GridPath[]) {
  const r = s.run('cabinet.joinSpaces', { cabinetId: c.id, paths: paths.map((p) => [...p]) });
  if (r.ok) pickSpaces(s, c.id, r.output?.paths as GridPath[]);
}

/** Sloučit: víc přihrádek = jen vybrané; jedna = celé dělení, ve kterém leží; dělení (po Tab) = samo. */
export function merge(s: Session, c: Cabinet) {
  const picked = pickedSpacesOf(c.id);
  if (picked.length > 1) return mergePicked(s, c, picked);
  const paths = targets(c).filter((p) => p.length || !leafOf(c, p));
  const at = outermost(paths.map((p) => (leafOf(c, p) ? p.slice(0, -1) : p)));
  each(s, 'Sloučit', at, (path) => s.run('cabinet.mergeSpace', { cabinetId: c.id, path }));
  if (at.length === 1) pickSpaces(s, c.id, at);
}

/** Smaže vybrané nohy, luby a lišty; vlastní podnož je druh podnože stolu, ten se mění výběrem jiné. */
function removeParts(s: Session, c: Cabinet, picked: readonly string[]): number {
  const parts = picked.flatMap((id) => pickedProfilePart(c, id) ?? []);
  for (const p of parts) s.run('cabinet.deleteProfilePart', { cabinetId: c.id, partId: p.id });
  if (!parts.length && picked.some(isPartPick)) s.toast('Podnož se mění výběrem jiné v Podnoži stolu');
  return parts.length;
}

/** Smazat: vybrané dílce (příčka a pevná police sloučí přihrádky); u přihrádek vyprázdnit (otevřená, bez polic). */
export function remove(s: Session, c: Cabinet) {
  if (deletePickedDim(s, c.id) || deletePickedAutoDims(s, c.id)) return;
  const picked = pickedBoardsOf(c.id);
  if (picked.length) {
    // Šatní tyč (rail:…) je kování přihrádky: Delete ji odebere (připomínka uživatele 2026-12-11 / 10).
    const rails = picked.filter(isRailId);
    // Kování na dílci (fit:…, E4b): Delete ho odebere.
    const fits = picked.filter(isFittingId).map((id) => id.slice(FITTING_PREFIX.length));
    // Nožky (leg:…) dává pravidlo soklu, Delete je nemaže – vypnou se druhem soklu.
    const boards = picked.filter(isBoardId);
    // Panely a díly přidělané na desku nebo mezi skříně.
    const items = picked.flatMap((id) => pickedItem(s.model, id)?.id ?? []);
    const mark = s.editor.mark();
    if (items.length) s.run('item.delete', { itemIds: items });
    for (const id of rails) s.run('cabinet.setRails', railsWith(s, c.id, id, null));
    if (fits.length) s.run('cabinet.removeFitting', { cabinetId: c.id, fittingIds: fits });
    const parts = removeParts(s, c, picked);
    const r = boards.length
      ? s.run('cabinet.deleteBoards', { cabinetId: c.id, boardIds: boards })
      : { ok: true };
    const steps =
      rails.length + parts + (boards.length ? 1 : 0) + (fits.length ? 1 : 0) + (items.length ? 1 : 0);
    if (steps > 1 && r.ok) s.editor.squash(mark, 'Smazat');
    // Dílce smazat nejde (třeba spotřebič v přihrádce, která by zmizela): nesmaže se nic, ani zbytek výběru.
    if (r.ok) pickBoard(s, c.id, null);
    else if (steps > 1) s.editor.rollback(mark);
    s.changed();
    return;
  }
  // Vyprázdní přihrádku; posuvné dveře před ní zůstanou.
  setContent(s, c, { front: 'none', shelves: 0, keepSliding: true });
}

/** Zámek: zamkne vybrané dílce; jsou-li všechny zamčené, odemkne je. */
export function toggleLock(s: Session, c: Cabinet) {
  const ids = pickedBoardsOf(c.id).filter((id) => c.boards.find((b) => b.id === id)?.gen);
  if (!ids.length) return;
  const all = ids.every((id) => c.boards.find((b) => b.id === id)?.locked);
  const mark = s.editor.mark();
  for (const boardId of ids) s.run('cabinet.setBoard', { cabinetId: c.id, boardId, locked: !all });
  if (ids.length > 1) s.editor.squash(mark, all ? 'Odemknout dílce' : 'Zamknout dílce');
  s.changed();
}
