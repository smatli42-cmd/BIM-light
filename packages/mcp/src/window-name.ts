// Jak se okno Claude Code představí v nabídce Připojit AI. Most spouští aplikace Claude často ze systémové složky, takže
// pracovní složka procesu (system32) nic neřekne: přednost má složka projektu, kterou Claude Code předává v proměnné
// CLAUDE_PROJECT_DIR, a k ní krátký popis práce od AI (app_list › label).
import { homedir } from 'node:os';
import { basename, parse } from 'node:path';

/** Složky, podle kterých okno poznat nejde. */
const useless = (dir: string): boolean =>
  /[\\/](system32|syswow64)[\\/]?$/i.test(dir) ||
  dir === parse(dir).root ||
  dir.toLowerCase() === homedir().toLowerCase();

/** Název složky projektu okna; null = nezná se (tlačítko ukáže jen čas a port). */
export function windowFolder(
  env: NodeJS.ProcessEnv = process.env,
  cwd: string = process.cwd(),
): string | null {
  for (const dir of [env['CLAUDE_PROJECT_DIR'], cwd]) if (dir && !useless(dir)) return basename(dir);
  return null;
}

/** Krátký popis práce od AI: jeden řádek, nejvýš 40 znaků. */
export const cleanLabel = (v: unknown): string => {
  const s = typeof v === 'string' ? v.replace(/\s+/g, ' ').trim() : '';
  return s.length > 40 ? `${s.slice(0, 39)}…` : s;
};
