// Zdvojená deska (připomínka uživatele – 7): dělení přihrádek s mezerou dvou tlouštěk korpusu a mezery
// mezi nimi = dvě desky vedle sebe (dvě skříně v jednom korpusu). Mezera dělení `bar` (mřížka polí) nese
// tloušťku celé dvojice; dílce generuje spaces.ts (twin).
import type { GridPath } from '../panel-grid/types.ts';
import { roleThickness } from './roles.ts';
import { laidSpaces } from './spaces.ts';
import type { Cabinet } from './types.ts';

/** Tloušťka mezery dělení pro dvojitou desku s mezerou `gap`. */
export const doubleBar = (c: Cabinet, gap = 0) => 2 * roleThickness(c.roles, 'carcass') + Math.max(0, gap);

/** Dělení, kterému patří deska dělení (příčka / pevná police) `boardId`; null = jiný dílec. */
export function barOfBoard(c: Cabinet, boardId: string): { path: GridPath; gap: number | null } | null {
  const gen = c.boards.find((b) => b.id === boardId)?.gen ?? '';
  const m = /^bar:([^:]+):\d+/.exec(gen);
  if (!m) return null;
  const path = m[1] === 'r' ? [] : (m[1] as string).split('.').map(Number);
  const split = laidSpaces(c).splits.find((x) => x.path.join() === path.join());
  if (!split) return null;
  const bar = laidSpaces(c).bars.find((x) => x.path.join() === path.join());
  const t = bar ? (split.dir === 'cols' ? bar.rect.x1 - bar.rect.x0 : bar.rect.z1 - bar.rect.z0) : 0;
  const s = roleThickness(c.roles, 'carcass');
  return { path, gap: t >= 2 * s - 0.5 ? Math.round(t - 2 * s) : null };
}
