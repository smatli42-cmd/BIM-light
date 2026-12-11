// Zdvojená deska (připomínka uživatele – 7): dělení s uloženou vlastností `double` (mezera mezi deskami,
// mm) = dvě desky vedle sebe (dvě skříně v jednom korpusu). Tloušťka desek jde z role korpusu, takže
// zdvojení přežije její změnu (kontrola: dřív se odvozovalo z tloušťky mezery). Dílce: bars.ts (twin).
import type { GridPath } from '../panel-grid/types.ts';
import { spacesOf } from './spaces.ts';
import type { Cabinet, SpaceNode } from './types.ts';

/** Dělení, kterému patří deska dělení (příčka / pevná police) `boardId`; null = jiný dílec. */
export function barOfBoard(c: Cabinet, boardId: string): { path: GridPath; gap: number | null } | null {
  const gen = c.boards.find((b) => b.id === boardId)?.gen ?? '';
  const m = /^bar:([^:]+):\d+/.exec(gen);
  if (!m) return null;
  const path = m[1] === 'r' ? [] : (m[1] as string).split('.').map(Number);
  let n: SpaceNode | undefined = spacesOf(c);
  for (const i of path) n = n?.kind === 'split' ? n.children[i] : undefined;
  if (n?.kind !== 'split') return null;
  return { path, gap: n.double ?? null };
}
