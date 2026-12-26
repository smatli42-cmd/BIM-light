// Počet stejných dílů pod sebou (maketa menu nábytku 5: Pod sebou, Rozteč): sloupec se pozná podle téže šablony a osy
// na téže ploše, takže ho jde měnit i později. Změna = smazat ostatní a rozmístit znovu, jeden krok Zpět.
import {
  faceExtent,
  faceOf,
  itemsOnFace,
  sameSource,
  type FaceMount,
  type Item,
  type Model,
} from '@bim-light/core';
import type { Session } from '../../session/session.ts';

/** Mezera, kterou dostane první přidaný díl (mm). */
const GAP = 40;

export interface Column {
  readonly items: readonly Item[];
  readonly count: number;
  readonly pitch: number;
  /** Nejvíc dílů, které se na plochu vejdou. */
  readonly max: number;
}

const v = (it: Item) => faceOf(it)?.v ?? 0;

export function columnOf(m: Model, it: Item, mount: FaceMount): Column {
  const items = [it, ...itemsOnFace(m, mount, it.id)]
    .filter((x) => sameSource(m, x, it) && Math.abs((faceOf(x)?.u ?? NaN) - mount.u) < 1)
    .sort((a, b) => v(b) - v(a));
  const x = faceExtent(m, it, mount);
  const h = x?.h ?? 0;
  const [top, next] = [items[0], items[1]];
  const pitch = top && next ? Math.round((v(top) - v(next)) * 10) / 10 : Math.round((h + GAP) / 10) * 10;
  const room = x ? x.v1 - x.v0 - h : 0;
  return { items, count: items.length, pitch, max: 1 + Math.floor(room / Math.max(pitch, 1) + 1e-6) };
}

/** Rozmístí sloupec znovu; jeho střed zůstane, kde je. */
export function setColumn(s: Session, it: Item, mount: FaceMount, count: number, pitch: number) {
  const now = columnOf(s.model, it, mount);
  const vs = now.items.map(v);
  const mid = (Math.max(...vs) + Math.min(...vs)) / 2;
  const others = now.items.filter((x) => x.id !== it.id).map((x) => x.id);
  const mark = s.editor.mark();
  const low = mid - ((count - 1) * pitch) / 2;
  const ok =
    (!others.length || s.run('item.delete', { itemIds: others }).ok) &&
    s.run('item.update', {
      itemId: it.id,
      mount: { kind: 'face', u: mount.u, v: count > 1 ? low : mid, angle: mount.angle },
    }).ok &&
    (count < 2 ||
      s.run('item.array', { itemId: it.id, rows: count, pitch: [pitch, pitch], centred: false }).ok);
  if (ok) s.editor.squash(mark, 'Počet dílů pod sebou');
  else s.editor.rollback(mark);
  s.changed();
}
