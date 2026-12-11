// Pevná police z lišty editoru skříně (připomínka uživatele – police 2): konstrukční police dělí přihrádku
// (dělení řad s příčkou, cabinet.splitSpace); nastavitelné police přihrádky se rozdělí mezi díly a jedna
// z nich se stane pevnou. Shift + klik pevnou polici ubere (cabinet.mergeSpace dělení přihrádky).
import { laidSpaces, type Cabinet, type GridPath } from '@bim-light/core';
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
    const mark = s.editor.mark();
    for (const path of leaves(c)) add(s, s.model.cabinets?.[c.id] ?? c, path);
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
