// Z jakého kódu most běží (fronta PM5-1): Claude Code ho často spouští z jiné složky, než na které se právě
// pracuje. Zjišťuje se při spuštění – pozdější `git pull` běžící most nezmění.
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

export interface BridgeVersion {
  /** Kořen repozitáře, ze kterého most běží. */
  readonly folder: string;
  /** Poslední commit a jeho datum; null = bez gitu. */
  readonly commit: string | null;
}

function read(): BridgeVersion {
  const folder = fileURLToPath(new URL('../../../', import.meta.url));
  try {
    const commit = execFileSync('git', ['-C', folder, 'log', '-1', '--format=%h %cs'], {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
      timeout: 2000,
    }).trim();
    return { folder, commit: commit || null };
  } catch {
    return { folder, commit: null };
  }
}

export const BRIDGE_VERSION: BridgeVersion = read();
