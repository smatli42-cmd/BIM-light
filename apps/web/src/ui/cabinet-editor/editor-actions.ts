// Akce lišty ikon editoru skříně (připomínka uživatele 2026-12-11 / 6): působí na výběr – vybrané přihrádky
// (nic nevybráno = celá skříň) nebo vybrané dílce. Víc přihrádek = jeden krok Zpět (squash), vše příkazy
// z registru (cabinet.splitSpace / setSpace / mergeSpace / setSpaceSize / deleteBoards / setBoard).
import {
  BAR_LENGTHS,
  handleInfo,
  handleRequest,
  drawerCount,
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
  type CabinetHandleKind,
  type GridPath,
} from '@bim-light/core';
import { pickBoard, pickedBoardsOf, pickedSpacesOf, pickSpaces } from '../../session/cabinet-board.ts';
import { deletePickedAutoDims } from '../../session/cabinet-auto-dims.ts';
import { deletePickedDim } from '../../session/cabinet-dim-tool.ts';
import { railsWith } from './rail-drag.ts';
import type { Session } from '../../session/session.ts';

/** Vybrané přihrádky; nic nevybráno (ani dílec) = celá skříň. */
export function targets(c: Cabinet): GridPath[] {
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
export function leaves(c: Cabinet): GridPath[] {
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
export const spaceAt = (c: Cabinet, path: GridPath) =>
  laidSpaces(c).spaces.find((x) => x.path.join() === path.join())?.panel;

export function setContent(s: Session, c: Cabinet, patch: Record<string, unknown>) {
  const paths = leaves(c);
  each(s, 'Obsah přihrádek', paths, (path) => s.run('cabinet.setSpace', { cabinetId: c.id, path, ...patch }));
}

/** Zásuvky jako police (připomínka uživatele 2026-12-11 / 9): klik přidá jednu, Shift + klik jednu ubere. */
export function drawers(s: Session, c: Cabinet, less = false) {
  const paths = leaves(c);
  each(s, 'Zásuvky', paths, (path) => {
    const sp = spaceAt(c, path);
    const cur = sp?.front === 'drawers' ? drawerCount(sp) : 0;
    const next = less ? cur - 1 : cur + 1;
    if (next < 1) {
      if (cur) s.run('cabinet.setSpace', { cabinetId: c.id, path, front: 'none' });
    } else s.run('cabinet.setSpace', { cabinetId: c.id, path, front: 'drawers', drawers: next });
  });
}

/** Na co dekor z palety: auto = vybrané dílce, jinak celá skříň. */
export type PaintMode = 'auto' | 'fronts' | 'role' | 'cabinet';

/** Výběr je dílec, ne tyč, kování nebo nožka. */
const isBoardId = (id: string) =>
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

/** Úchytka čel výběru; madlo opakovaným klikem vezme další rozteč z řady (BAR_LENGTHS). */
export function handle(s: Session, c: Cabinet, kind: CabinetHandleKind | null) {
  const paths = leaves(c);
  const cur = paths.length ? spaceAt(c, paths[0] as GridPath)?.handle : undefined;
  let length: number | undefined;
  if (kind === 'bar') {
    const info = cur && handleInfo(s.model, cur);
    const i = info?.kind === 'bar' ? BAR_LENGTHS.indexOf(info.size as (typeof BAR_LENGTHS)[number]) : -1;
    length = i < 0 ? 160 : BAR_LENGTHS[(i + 1) % BAR_LENGTHS.length];
  }
  const spec = kind ? handleRequest(kind, length) : null;
  each(s, 'Úchytka', paths, (path) => s.run('cabinet.setSpace', { cabinetId: c.id, path, handle: spec }));
}

/** Sloučit: přihrádka = dělení, ve kterém leží; dělení (po Tab) = samo. */
export function merge(s: Session, c: Cabinet) {
  const paths = targets(c).filter((p) => p.length || !leafOf(c, p));
  const at = outermost(paths.map((p) => (leafOf(c, p) ? p.slice(0, -1) : p)));
  each(s, 'Sloučit', at, (path) => s.run('cabinet.mergeSpace', { cabinetId: c.id, path }));
  if (at.length === 1) pickSpaces(s, c.id, at);
}

export function equal(s: Session, c: Cabinet) {
  const paths = targets(c).filter((p) => p.length);
  each(s, 'Srovnat na stejné', paths, (path) =>
    s.run('cabinet.setSpaceSize', { cabinetId: c.id, path, equal: true }),
  );
}

/** Smaže vybrané nohy, luby a lišty; vlastní podnož je druh podnože stolu, ten se mění výběrem jiné. */
function removeParts(s: Session, c: Cabinet, picked: readonly string[]): number {
  const parts = picked.flatMap((id) => pickedProfilePart(c, id) ?? []);
  for (const p of parts) s.run('cabinet.deleteProfilePart', { cabinetId: c.id, partId: p.id });
  if (!parts.length && picked.some(isPartPick)) s.toast('Podnož se mění výběrem jiné v Podnoži stolu');
  return parts.length;
}

/** Smazat: vybrané dílce; u přihrádek vyprázdnit (otevřená, bez polic). */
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
    if (steps > 1) s.editor.squash(mark, 'Smazat');
    if (r.ok) pickBoard(s, c.id, null);
    return;
  }
  setContent(s, c, { front: 'none', shelves: 0 });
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
