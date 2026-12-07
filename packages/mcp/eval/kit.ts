// Společné části zkušebních zadání: zóny stopy, otevření ukázky, opravy podle pravidel z pokynů pro AI
// a sběr nesplněných očekávání.
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { mkdtempSync } from 'node:fs';
import type { Player } from './harness.ts';

export type Xy = readonly [number, number];
const pts = (a: readonly Xy[]) => a.map(([x, y]) => ({ x, y }));

/** Rameno: levý a pravý okraj ve směru výstupu. */
export const flight = (left: readonly Xy[], right: readonly Xy[]) => ({
  kind: 'flight',
  left: pts(left),
  right: pts(right),
});
export const landing = (outline: readonly Xy[] | 'auto') => ({
  kind: 'landing',
  outline: outline === 'auto' ? 'auto' : pts(outline),
});

export interface Finding {
  key: string;
  text: string;
  fixes?: { tool?: string; command: string; args: Record<string, unknown>; effect: string }[];
}
export interface StairGet {
  risers: number;
  riser: number;
  perFlight: number[];
  label: string;
  zones: { kind: string }[];
  turns: { turn: number; kind: string }[];
  flights: { going: number; riser: number; winders: number; narrowest: number | null }[];
}

/** Nový soubor `name`.bim z ukázky (výchozí v nové dočasné složce); vrátí id prvního podlaží. */
export function openSample(
  p: Player,
  sample: string,
  name: string,
  dir = mkdtempSync(join(tmpdir(), 'bim-eval-')),
) {
  const path = join(dir, `${name}.bim`).replace(/\\/g, '/');
  const o = p.call<{ summary: { storeys: { id: string }[] } }>('project_open', {
    path,
    create: true,
    sample,
  });
  return { path, dir, storeyId: o.summary.storeys[0]?.id ?? '' };
}

export const findings = (p: Player, stairId: string) =>
  p.call<{ findings: Finding[] }[]>('stair_check', { stairId })[0]?.findings ?? [];

export const getStair = (p: Player, stairId: string, detail?: 'steps') =>
  p.call<StairGet>('stair_get', { stairId, ...(detail ? { detail } : {}) });

/**
 * Opravy podle pokynů pro AI: nejvýš tři kola; přednost má oprava, která nemění půdorys (stair.setDivision,
 * stair.update) – změnu stopy by AI musela potvrdit s uživatelem. Vrací počet provedených oprav.
 */
export function autoFix(p: Player, stairId: string, skip: readonly string[] = ['railing']): number {
  let done = 0;
  for (let round = 0; round < 3; round++) {
    const fixes = findings(p, stairId)
      .filter((f) => !skip.includes(f.key))
      .flatMap((f) => f.fixes ?? []);
    const fix = fixes.find((x) => x.command !== 'stair.setFootprint') ?? fixes[0];
    if (!fix) return done;
    p.call(fix.tool ?? fix.command, fix.args);
    done++;
  }
  return done;
}

/** Sběr nesplněných očekávání (zadání neselže na první chybě, vypíše všechny). */
export class Expect {
  readonly problems: string[] = [];
  eq(what: string, actual: unknown, expected: unknown) {
    if (JSON.stringify(actual) !== JSON.stringify(expected))
      this.problems.push(`${what}: ${JSON.stringify(actual)}, čekáno ${JSON.stringify(expected)}`);
  }
  near(what: string, actual: number, expected: number, tol = 0.5) {
    if (!(Math.abs(actual - expected) <= tol))
      this.problems.push(`${what}: ${actual}, čekáno ${expected} ± ${tol}`);
  }
  ok(what: string, cond: boolean) {
    if (!cond) this.problems.push(what);
  }
  /** Žádné nálezy kontroly (kromě vyjmenovaných klíčů). */
  clean(p: Player, stairId: string, except: readonly string[] = []) {
    const left = findings(p, stairId).filter((f) => !except.includes(f.key));
    this.ok(`nálezy kontroly: ${left.map((f) => `${f.key} (${f.text})`).join('; ')}`, left.length === 0);
  }
}

/** Zadání: věta uživatele, ukázka pro nový soubor a deterministické řešení s očekáváními. */
export interface EvalCase {
  readonly id: string;
  readonly source: string;
  /** Věta uživatele pro běh s AI. */
  readonly prompt: string;
  readonly sample: string;
  solve(p: Player, e: Expect, env: { storeyId: string; path: string }): void;
}
