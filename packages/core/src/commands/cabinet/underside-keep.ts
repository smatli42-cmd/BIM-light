// Změna výšky pod dnem (cabinet.setUnderside): spodek korpusu se posune, ale co do skříně přidal uživatel – ruční a
// zamčené dílce, výřezy, háčky, lišty a kusy na deskách – zůstane v prostoru, kde bylo.
import type { Board, Cabinet } from '../../cabinet/types.ts';
import type { Id } from '../../ids/index.ts';
import type { Item } from '../../item/types.ts';
import type { Model } from '../../model/types.ts';

const upright = (b: Board) => b.orientation !== 'flat';

/** Police posazená rukou do výšky: přestavba korpusu ji posune s ostatními, nebo jí výšku vezme. */
const placed = (b: Board): boolean =>
  !!b.locked && b.orientation === 'flat' && /^(?:shelf|pullout):/.test(b.gen ?? '');

/** Dílec o `by` níž v soustavě skříně; stojí-li na jejím spodku, změní výšku a nahoře drží. */
function kept(b: Board, was: Board | undefined, by: number): Board {
  if (was && placed(was)) return { ...b, z: Math.max(0, was.z - by), locked: true };
  if (b.gen && !b.locked) return b;
  // Ručně upravený dílec korpusu se nové výšce přizpůsobil už s ním.
  if (was && (b.z !== was.z || (upright(b) && b.width !== was.width))) return b;
  const z = b.z - by;
  const stands = upright(b) && (b.z <= 0.5 || z < 0);
  if (!stands) return { ...b, z: Math.max(0, z) };
  return { ...b, z: 0, width: Math.max(1, z + b.width) };
}

/** Spodek svislého dílce nad podlahou; výřezy a kusy na něm se měří od něj. */
const lowOf = (c: Cabinet, id: string) => {
  const b = c.boards.find((x) => x.id === id);
  return b && upright(b) ? c.elevation + b.z : null;
};

export function keepInPlace(was: Cabinet, m: Model, id: Id): Model {
  const c = m.cabinets[id];
  const by = c ? c.elevation - was.elevation : 0;
  if (!c || !by) return m;
  const before = new Map(was.boards.map((b) => [b.id, b]));
  const moved: Cabinet = { ...c, boards: c.boards.map((b) => kept(b, before.get(b.id), by)) };
  /** O kolik se zvedl spodek dílce. */
  const rise = (boardId: string) => {
    const [a, b] = [lowOf(was, boardId), lowOf(moved, boardId)];
    return a === null || b === null ? 0 : b - a;
  };
  const boards = moved.boards.map((b) => {
    const up = b.cutouts?.length ? rise(b.id) : 0;
    return up ? { ...b, cutouts: b.cutouts?.map((x) => (x.joint ? x : { ...x, y: x.y - up })) } : b;
  });
  const fittings = moved.fittings?.map((f) => (f.z === undefined ? f : { ...f, z: f.z - by }));
  const items = Object.values(m.items).flatMap((it): [string, Item][] => {
    const at = it.mount;
    if (at?.kind !== 'face' || !('board' in at.host) || at.host.board[0] !== id) return [];
    const up = rise(at.host.board[1]);
    return up ? [[it.id, { ...it, mount: { ...at, v: at.v - up } }]] : [];
  });
  return {
    ...m,
    cabinets: { ...m.cabinets, [id]: { ...moved, boards, ...(fittings && { fittings }) } as Cabinet },
    ...(items.length && { items: { ...m.items, ...Object.fromEntries(items) } }),
  };
}
