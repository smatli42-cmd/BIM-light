// Je most stejně starý jako program? (kontrola mostu 2026-12-23) Most běží ze složky, kterou má uživatel zapsanou
// v Claude Code; ta může být o desítky změn pozadu za webem a nikdo se to nedozví – AI pak nezná nové příkazy a soubor
// z webu neotevře. Porovnává se bez sítě: s větví origin/main, jak ji složka zná (stahuje ji každé okno Claude Code,
// které v repozitáři pracuje), a s formátem dat připojené stránky. Nic se samo neaktualizuje.
import { execFile } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { promisify } from 'node:util';
import { SCHEMA_VERSION } from '@bim-light/core';
import { BRIDGE_VERSION } from './version.ts';

/** Kolik změn jádra a mostu na main ještě nevadí (main se posouvá desetkrát denně). */
export const BEHIND_LIMIT = 30;

const TYPES = 'packages/core/src/model/types.ts';

export interface RepoState {
  /** Commit, ze kterého běžící most startoval, a commit složky teď. */
  readonly started: string | null;
  readonly head: string | null;
  /** Formát dat běžícího mostu, složky na disku a origin/main. */
  readonly schema: number;
  readonly folderSchema: number | null;
  readonly mainSchema: number | null;
  /** Kolik změn jádra a mostu má origin/main navíc proti složce. */
  readonly behind: number | null;
}

/** Zpráva pro AI: co nesedí a co s tím má uživatel (nebo AI s jeho souhlasem) udělat. */
export interface UpdateNotice {
  readonly problem: string;
  readonly tellUser: string;
}

const RESTART = 'spusť toto okno Claude Code znovu (most se načítá jen při startu)';

/** Stav složky mostu; null = most je aktuální (nebo se to nedá zjistit). */
export function folderNotice(s: RepoState, folder: string): UpdateNotice | null {
  const oldFolder = (s.mainSchema ?? 0) > (s.folderSchema ?? s.schema) || (s.behind ?? 0) > BEHIND_LIMIT;
  if (oldFolder)
    return {
      problem:
        `Most k AI je starší než program: složka ${folder} má formát dat ${s.folderSchema ?? s.schema}, ` +
        `aktuální je ${s.mainSchema ?? '?'} (novějších změn: ${s.behind ?? '?'}). Nové příkazy mu chybí a soubor ` +
        'z novějšího programu neotevře.',
      tellUser: `Ve složce ${folder} spusť git pull --ff-only a npm install (můžeš to nabídnout, že uděláš ty), pak ${RESTART}.`,
    };
  if ((s.folderSchema ?? 0) > s.schema)
    return {
      problem: `Běžící most má formát dat ${s.schema}, jeho složka už ${s.folderSchema} – okno běží se starým mostem.`,
      tellUser: `Stačí restart: ${RESTART}.`,
    };
  return null;
}

/** Rozdíl formátu dat mostu a připojené stránky; null = stejný. */
export function pageNotice(pageSchema: number, schema: number = SCHEMA_VERSION): UpdateNotice | null {
  if (pageSchema === schema) return null;
  const problem = `Most má formát dat ${schema}, otevřený program ${pageSchema}.`;
  return pageSchema < schema
    ? {
        problem,
        tellUser: 'Program je starší: ulož projekt a obnov stránku (Ctrl+F5), pak znovu Připojit AI.',
      }
    : {
        problem: `${problem} V programu pracovat jde, soubor z něj ale most neotevře.`,
        tellUser: `Aktualizuj složku mostu ${BRIDGE_VERSION.folder} (git pull --ff-only, npm install) a ${RESTART}.`,
      };
}

export const noticeText = (n: UpdateNotice | null): string | null =>
  n && `Upozornění: ${n.problem} Řekni uživateli: ${n.tellUser}`;

const run = promisify(execFile);
const schemaIn = (text: string | null) => Number(/SCHEMA_VERSION = (\d+)/.exec(text ?? '')?.[1]) || null;

/** Přečte stav složky mostu z gitu (jen čte, bez sítě). */
export async function readRepo(folder: string = BRIDGE_VERSION.folder): Promise<RepoState> {
  const git = (...args: string[]) =>
    run('git', ['-C', folder, ...args], { timeout: 3000, windowsHide: true, maxBuffer: 1e7 }).then(
      (r) => r.stdout.trim(),
      () => null,
    );
  const [head, behind, main] = await Promise.all([
    git('log', '-1', '--format=%h %cs'),
    git('rev-list', '--count', 'HEAD..origin/main', '--', 'packages/core', 'packages/mcp'),
    git('show', `origin/main:${TYPES}`),
  ]);
  let disk: string | null = null;
  try {
    disk = readFileSync(join(folder, TYPES), 'utf8');
  } catch {
    // Složka bez zdrojů – porovná se jen s origin/main.
  }
  return {
    started: BRIDGE_VERSION.commit,
    head,
    schema: SCHEMA_VERSION,
    folderSchema: schemaIn(disk),
    mainSchema: schemaIn(main),
    behind: behind === null ? null : Number(behind),
  };
}

/** Upozornění na zastaralou složku; výsledek platí CHECK_MS, ať se git nespouští při každém volání. */
export class Freshness {
  private at = 0;
  private last: Promise<UpdateNotice | null> | null = null;

  constructor(
    private readonly folder: string = BRIDGE_VERSION.folder,
    private readonly read: (folder: string) => Promise<RepoState> = readRepo,
    private readonly checkMs = 60_000,
  ) {}

  notice(): Promise<UpdateNotice | null> {
    if (!this.last || Date.now() - this.at > this.checkMs) {
      this.at = Date.now();
      this.last = this.read(this.folder).then(
        (s) => folderNotice(s, this.folder),
        () => null,
      );
    }
    return this.last;
  }
}
