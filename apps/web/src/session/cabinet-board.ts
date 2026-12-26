// Vybraný dílec skříně (nábytek N1b): dílec zvolený v info boxu se zvýrazní v půdorysu a dostane úchopy.
// Jen stav rozhraní (neukládá se, nepatří do Zpět); platí, dokud je vybraná jediná skříň, ke které patří.
// V editoru skříně jde vybrat víc dílců nebo víc přihrádek (Ctrl / Shift + klik).
import type { Board, Cabinet, GridPath, Id, Model } from '@bim-light/core';
import {
  isFittingId,
  isLegId,
  isPartPick,
  isRailId,
  itemKindOf,
  LEG_PREFIX,
  legsAt,
  pickedFittingBox,
  pickedItem,
  pickedPartBox,
  railBox,
} from '@bim-light/core';
import type { Session } from './session.ts';

let picked: { readonly cabinetId: Id; readonly boardIds: readonly string[] } | null = null;

/** Id vybraného dílce skříně (první z vybraných; pro panel dílce a obrys v půdorysu). */
export const pickedBoardOf = (cabinetId: Id): string | null =>
  picked?.cabinetId === cabinetId ? (picked.boardIds[0] ?? null) : null;

/** Všechny vybrané dílce skříně (Ctrl+klik jich vybere víc – připomínka uživatele 2026-12-11 / 6). */
export const pickedBoardsOf = (cabinetId: Id): readonly string[] =>
  picked?.cabinetId === cabinetId ? picked.boardIds : [];

/** Vybraný dílec jediné vybrané skříně. */
export function pickedBoard(s: Session): { c: Cabinet; b: Board } | null {
  const id = s.selection.sole('cabinetIds');
  return id ? boardIn(s.model, id) : null;
}

function boardIn(m: Model, cabinetId: Id): { c: Cabinet; b: Board } | null {
  const c = m.cabinets[cabinetId];
  const boardId = pickedBoardOf(cabinetId);
  const b = c && boardId ? c.boards.find((x) => x.id === boardId) : undefined;
  return c && b ? { c, b } : null;
}

/** Zvolí dílec (null = žádný; `add` = Ctrl / Shift přidá nebo ubere) a překreslí rozhraní; přihrádky se zruší. */
export function pickBoard(s: Session, cabinetId: Id, boardId: string | null, add = false) {
  const was = add ? pickedBoardsOf(cabinetId) : [];
  const ids = !boardId ? was : was.includes(boardId) ? was.filter((x) => x !== boardId) : [...was, boardId];
  picked = ids.length ? { cabinetId, boardIds: ids } : null;
  spaces = null;
  s.changed();
}

/** Vybrané přihrádky v editoru skříně (navrh-editor-skrine 2.3): cesty ve stromu přihrádek. */
let spaces: { readonly cabinetId: Id; readonly paths: readonly GridPath[] } | null = null;

export const pickedSpacesOf = (cabinetId: Id): readonly GridPath[] =>
  spaces?.cabinetId === cabinetId ? spaces.paths : [];

const same = (a: GridPath, b: GridPath) => a.length === b.length && a.every((v, i) => v === b[i]);

/** Zvolí přihrádky (prázdné = žádná); `add` = Ctrl / Shift (přidá / ubere); výběr dílce se zruší. */
export function pickSpaces(s: Session, cabinetId: Id, paths: readonly GridPath[], add = false) {
  const was = add ? pickedSpacesOf(cabinetId) : [];
  const out = [...was];
  for (const p of paths) {
    const at = out.findIndex((q) => same(q, p));
    if (at >= 0 && add) out.splice(at, 1);
    else if (at < 0) out.push(p);
  }
  spaces = out.length ? { cabinetId, paths: out } : null;
  picked = null;
  s.changed();
}

/** Tab: vybraná přihrádka → nadřazené dělení (sloupec → celá skříň), jako přepínání výběru v Revitu. */
export function pickParentSpace(s: Session, cabinetId: Id): boolean {
  const [first] = pickedSpacesOf(cabinetId);
  if (!first?.length) return false;
  pickSpaces(s, cabinetId, [first.slice(0, -1)]);
  return true;
}

/** Existuje přihrádka (cesta ve stromu přihrádek)? */
function hasSpace(c: Cabinet, path: GridPath): boolean {
  let n = c.spaces;
  for (const i of path) {
    if (!n || n.kind !== 'split') return false;
    n = n.children[i];
  }
  return !!n;
}

/**
 * Výběr po změně modelu (Zpět, šablona, sloučení): zahodí přihrádky a dílce, které ve skříni už nejsou
 * (připomínka uživatele – editor po Zpět spadl na výběru přihrádky, která zmizela). Volá okno editoru.
 */
export function prunePicks(m: Model, c: Cabinet) {
  if (spaces?.cabinetId === c.id && spaces.paths.some((p) => !hasSpace(c, p))) {
    const paths = spaces.paths.filter((p) => hasSpace(c, p));
    spaces = paths.length ? { cabinetId: c.id, paths } : null;
  }
  // Šatní tyč (rail:…) není dílec – zůstane, dokud je přihrádka s tyčí (připomínka uživatele 10).
  const alive = (id: string) =>
    isRailId(id)
      ? !!railBox(c, id)
      : isFittingId(id)
        ? !!pickedFittingBox(m, c, id)
        : isLegId(id)
          ? Number(id.slice(LEG_PREFIX.length)) <= (legsAt(c)?.points.length ?? 0)
          : itemKindOf(id)
            ? !!pickedItem(m, id)
            : isPartPick(id)
              ? !!pickedPartBox(m, c, id)
              : c.boards.some((b) => b.id === id);
  if (picked?.cabinetId === c.id && picked.boardIds.some((id) => !alive(id))) {
    const boardIds = picked.boardIds.filter(alive);
    picked = boardIds.length ? { cabinetId: c.id, boardIds } : null;
  }
}
