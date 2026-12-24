// Port podle worktree (průzkum postupu 4.3): dvě sessions v různých worktree, které pouštějí e2e najednou,
// nesmí dostat stejný port. Posun se odvodí z cesty ke kořeni repa (název worktree), v rámci jednoho běhu
// se k němu přičte index souběžného běhu (TEST_PARALLEL_INDEX). Čistá funkce – test tools/worktree-port.
import { fileURLToPath } from 'node:url';

/** Kořen repa (worktree), ve kterém e2e běží. */
export const ROOT = fileURLToPath(new URL('../../../', import.meta.url));

/** Otisk FNV-1a textu (jen na rozložení, ne bezpečnost). */
export function hash(text: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 0x01000193);
  return h >>> 0;
}

/** Port z rozsahu [first, first + count): podle worktree a indexu souběžného běhu. */
export function portFor(root: string, index: number, first: number, count: number): number {
  const norm = root.replaceAll('\\', '/').replace(/\/+$/, '').toLowerCase();
  return first + ((hash(norm) + index) % count);
}

/** Port náhledu sestavení (vite preview): v CI pevný, místně podle worktree (playwright.config.ts). */
export const PREVIEW_PORT = process.env['CI'] ? 4317 : portFor(ROOT, 0, 4320, 60);
