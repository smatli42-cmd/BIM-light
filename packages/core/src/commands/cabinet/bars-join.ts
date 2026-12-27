// Smazání příčky nebo pevné police = sloučení přihrádek, které dělila (připomínka uživatele 2026-12-27: po Delete
// zůstávalo dělení bez desky). Zdvojené desky se slučují, až když mizí obě.
import { barOfBoard } from '../../cabinet/double.ts';
import { joinAtBar } from '../../cabinet/inside-join.ts';
import type { Board, Cabinet } from '../../cabinet/types.ts';
import type { Id } from '../../ids/index.ts';
import type { Model } from '../../model/types.ts';
import { fail } from '../types.ts';
import { withSlots } from './inside.ts';
import { cabinetOf, putCabinet, withAttached } from './shared.ts';

/** Klíč přepážky dílce (u zdvojené společný oběma deskám); null = dílec přihrádky nedělí. */
const barKey = (b: Board | undefined) => /^bar:[^:]+:\d+/.exec(b?.gen ?? '')?.[0] ?? '';
const boardOf = (c: Cabinet, id: string) => c.boards.find((b) => b.id === id);

/** Desky z `ids`, které mizí i s přepážkou; ostatní se jen smažou. */
export function barBoards(c: Cabinet, ids: readonly string[]): ReadonlySet<string> {
  const keys = new Set(wholeBars(c, new Set(ids)).map((id) => barKey(boardOf(c, id))));
  return new Set(ids.filter((id) => keys.has(barKey(boardOf(c, id)))));
}

/** Desky, se kterými zmizí celá přepážka: po jedné na přepážku. */
function wholeBars(c: Cabinet, gone: ReadonlySet<string>): string[] {
  if (!c.corpus) return [];
  const keys = new Map<string, string>();
  for (const b of c.boards) {
    const key = barKey(b);
    if (key && gone.has(b.id) && barOfBoard(c, b.id)) keys.set(key, b.id);
  }
  for (const b of c.boards) if (!gone.has(b.id)) keys.delete(barKey(b));
  return [...keys.values()];
}

/** Model bez přepážek mezi `boardIds`: přihrádky se sloučí jako cabinet.joinSpaces. */
export function withoutBars(model: Model, cabinetId: Id, boardIds: readonly string[]): Model {
  const start = cabinetOf(model, cabinetId);
  let m = model;
  let left = wholeBars(start, new Set(boardIds));
  // Příčka mezi policemi na obou stranách jde sloučit, až zmizí police jedné z nich.
  while (left.length) {
    let why = '';
    const next = left.filter((id) => {
      const c = cabinetOf(m, cabinetId);
      const board = c.boards.find((b) => b.id === id);
      if (!board) return false;
      const r = joinAtBar(c, board);
      if (typeof r === 'string') return !!(why = r);
      m = withAttached(withSlots(putCabinet(m, r.cabinet), cabinetId, r.moves), c);
      return false;
    });
    if (next.length === left.length)
      fail('invalid', `${why}. Samotnou desku odebere Nastavit › Odebrat jen desku`);
    left = next;
  }
  return m;
}
