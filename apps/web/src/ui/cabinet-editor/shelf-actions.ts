// Pevná police z lišty editoru skříně (připomínka uživatele – police 2): konstrukční police dělí přihrádku
// (dělení řad s příčkou, cabinet.splitSpace); nastavitelné police přihrádky se rozdělí mezi díly a jedna
// z nich se stane pevnou. Shift + klik pevnou polici ubere (cabinet.mergeSpace dělení přihrádky).
import { barOfBoard, laidSpaces, type Cabinet, type GridPath } from '@bim-light/core';
import { pickedBoardsOf } from '../../session/cabinet-board.ts';
import type { Session } from '../../session/session.ts';
import { each, leaves, outermost, spaceAt, targets } from './editor-actions.ts';

const share = (k: number, n: number, i: number) => Math.floor(k / n) + (i < k % n ? 1 : 0);

function add(s: Session, c: Cabinet, path: GridPath) {
  const k = Math.max(0, (spaceAt(c, path)?.shelves ?? 0) - 1);
  if (!s.run('cabinet.splitSpace', { cabinetId: c.id, path, dir: 'rows', count: 2 }).ok) return;
  for (const i of [0, 1])
    s.run('cabinet.setSpace', { cabinetId: c.id, path: [...path, i], shelves: share(k, 2, i) });
}

/** Dělení na řady (pevné police): vybrané dělení samo, jinak rodič vybrané přihrádky. */
function rowsParent(c: Cabinet, path: GridPath): GridPath | null {
  const rows = (p: GridPath) => laidSpaces(c).splits.find((x) => x.path.join() === p.join())?.dir === 'rows';
  if (rows(path)) return path;
  const up = path.slice(0, -1);
  return path.length && rows(up) ? up : null;
}

export function fixedShelf(s: Session, c: Cabinet, less: boolean) {
  if (!less) {
    // Dělení a police obou dílů = jeden krok Zpět i u jedné přihrádky.
    const paths = leaves(c);
    if (!paths.length) return s.toast('Pevná police: nejdřív klikni v kresbě na přihrádku');
    const mark = s.editor.mark();
    for (const path of paths) add(s, s.model.cabinets?.[c.id] ?? c, path);
    s.editor.squash(mark, 'Pevná police');
    return s.changed();
  }
  const ups = targets(c)
    .map((p) => rowsParent(c, p))
    .filter((p): p is GridPath => !!p);
  // Vnořené dělení uvnitř slučovaného zmizí s ním – sloučit jen nejvyšší.
  const uniq = outermost(ups);
  if (!uniq.length) return s.toast('Pevná police: vyber přihrádku pod nebo nad pevnou policí');
  each(s, 'Ubrat pevnou polici', uniq, (path) => s.run('cabinet.mergeSpace', { cabinetId: c.id, path }));
}

/**
 * Zdvojit (připomínka uživatele – 7): vybrané příčky / pevné police jako dvě desky vedle sebe; jsou-li
 * všechny už zdvojené, vrátí jednu desku. Jeden krok Zpět.
 */
export function doubleBars(s: Session, c: Cabinet) {
  const at = pickedBoardsOf(c.id)
    .map((id) => barOfBoard(c, id))
    .filter((x): x is NonNullable<typeof x> => !!x);
  if (!at.length) return s.toast('Zdvojit: vyber příčku nebo pevnou polici');
  const double = !at.every((x) => x.gap !== null);
  // Už zdvojené desky (i s mezerou uživatele) zůstanou, jak jsou.
  const paths = outermost(at.filter((x) => !double || x.gap === null).map((x) => x.path));
  each(s, double ? 'Zdvojit desku' : 'Jedna deska', paths, (path) =>
    s.run('cabinet.doubleBar', { cabinetId: c.id, path, double }),
  );
}
