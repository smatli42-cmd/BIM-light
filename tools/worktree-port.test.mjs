// Průzkum postupu 4.3: port mostu v e2e podle worktree – dvě worktree dostanou (zpravidla) jiný port,
// vždy z rozsahu, který stránka při hledání mostu zkouší.
import { describe, expect, it } from 'vitest';
import { LIVE_PORTS } from '../packages/core/src/ai-session/live-protocol.ts';
import { portFor } from '../apps/web/e2e/worktree-port.ts';

describe('průzkum postupu 4.3: port mostu v e2e podle worktree', () => {
  const roots = ['a', 'postup-testy-3e9166', 'deska-ds2', 'most-flaky', 'r1-ci-nahled'].map(
    (n) => `D:/Claude/BIM-light/.claude/worktrees/${n}/`,
  );

  it('port je vždy mezi porty, které stránka zkouší (17330–17340)', () => {
    for (const r of roots)
      for (let i = 0; i < 12; i++) {
        const p = portFor(r, i, 17330, 11);
        expect(LIVE_PORTS).toContain(p);
        expect(p).toBeGreaterThanOrEqual(17330);
      }
  });

  it('různé worktree mají různé porty; zápis cesty (lomítka, velikost písmen) nehraje roli', () => {
    const ports = roots.map((r) => portFor(r, 0, 17330, 11));
    expect(new Set(ports).size).toBeGreaterThan(1);
    expect(portFor('D:\\Claude\\X\\', 0, 17330, 11)).toBe(portFor('d:/claude/x', 0, 17330, 11));
  });

  it('souběžné běhy v jedné worktree mají každý svůj port', () => {
    const r = roots[1];
    const ports = [0, 1, 2, 3, 4, 5].map((i) => portFor(r, i, 17330, 11));
    expect(new Set(ports).size).toBe(6);
  });
});
