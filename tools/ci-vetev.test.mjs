import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { branchTarget, previewSlug } from './ci-vetev.mjs';
import { pickRun } from './pages-pick.mjs';

const T = 'postup-ci-prepinace / větve';
const ci = readFileSync('.github/workflows/ci.yml', 'utf8');
const pages = readFileSync('.github/workflows/pages.yml', 'utf8');
/** Text jedné úlohy ci.yml (od `  jméno:` po další úlohu). */
const job = (name) => ci.split(/\n {2}(?=[a-z0-9]+:\n)/).find((j) => j.startsWith(`${name}:`)) ?? '';

describe(`${T}: co CI udělá s větví`, () => {
  it(`${T} 1: main a stará nahled beze změny, auto/ bez vlastního sestavení, nahledy/<jméno> do podsložky`, () => {
    expect(branchTarget('main')).toEqual({ kind: 'main', base: '/BIM-light/', artifact: 'web-main' });
    expect(branchTarget('nahled')?.base).toBe('/BIM-light/nahled/');
    expect(branchTarget('auto/oprava-koty')?.kind).toBe('auto');
    expect(branchTarget('nahledy/Řez-oken 2')).toEqual({
      kind: 'nahled-vetev',
      base: '/BIM-light/nahled/rez-oken-2/',
      artifact: 'web-nahled-rez-oken-2',
    });
    expect(branchTarget('claude/pokus')).toBeNull();
  });

  it(`${T} 2: jméno náhledu nesmí zabrat složku staré větve nahled`, () => {
    expect(previewSlug('nahledy/assets')).toBeNull();
    expect(previewSlug('nahledy/---')).toBeNull();
    expect(previewSlug(`nahledy/${'a'.repeat(60)}`)).toHaveLength(40);
  });

  it(`${T} 3: web-main z běhu větve auto/ patří k main (nahraje se jen po sloučení), z jiné větve ne`, () => {
    const a = (id, branch) => ({
      expired: false,
      workflow_run: { id, head_branch: branch, repository_id: 1, head_repository_id: 1 },
    });
    expect(pickRun([a(10, 'main'), a(12, 'auto/x'), a(14, 'nahledy/y')], 'main')).toBe(12);
    expect(pickRun([a(10, 'main'), a(14, 'nahledy/y')], 'nahledy/y')).toBe(14);
  });
});

describe(`${T}: workflowy`, () => {
  it(`${T} 4 (pokyn uživatele 2026-12-18): testy v prohlížeči přeskakují jen náhledy (nahled, nahledy/), auto/ a main je mají vždy`, () => {
    expect(ci).toContain("branches: [main, nahled, 'auto/**', 'nahledy/**']");
    const e2e = job('e2e');
    expect(e2e).toContain(
      "(github.ref != 'refs/heads/nahled' && !startsWith(github.ref, 'refs/heads/nahledy/'))",
    );
    expect(e2e).toContain("github.event_name == 'workflow_dispatch'");
    expect(e2e).not.toContain('auto/');
    expect(job('web')).toContain(
      "(github.ref == 'refs/heads/nahled' || startsWith(github.ref, 'refs/heads/nahledy/'))",
    );
    expect(job('merge')).toContain("needs.e2e.result == 'success'");
  });

  it(`${T} 5: sloučení jen fast-forward po všech kontrolách, pak nasazení; nic nepřepisuje main násilím`, () => {
    const merge = job('merge');
    expect(merge).toContain('needs: [static, guard, unit, e2e]');
    expect(merge).toContain("needs.e2e.result == 'success'");
    expect(merge).toContain('git merge-base --is-ancestor origin/main "$GITHUB_SHA"');
    expect(merge).toContain('git push origin "$GITHUB_SHA:refs/heads/main"');
    expect(merge).toContain('gh workflow run pages.yml --ref main');
    expect(merge).not.toMatch(/--force[^-]|-f .*main|:refs\/heads\/main"? --force/);
    expect(merge).toContain('--soubeh-schema');
  });

  it(`${T} 6: hlídač změn je brána sestavení; na main jen upozorní`, () => {
    expect(job('web')).toContain("needs.guard.result == 'success'");
    expect(job('guard')).toContain("continue-on-error: ${{ github.ref == 'refs/heads/main' }}");
  });

  it(`${T} 7: nasazení skládá náhledy větví nahledy/ a reaguje na smazání větve`, () => {
    expect(pages).toContain("branches: [main, nahled, 'nahledy/**']");
    expect(pages).toContain('  delete:');
    expect(pages).toContain('web-nahled-$slug');
  });

  it(`${T} 8: karanténa běží zvlášť a neblokuje`, () => {
    const q = job('quarantine');
    expect(q).toContain('continue-on-error: true');
    expect(q).toContain("E2E_KARANTENA: '1'");
    expect(job('web')).not.toContain('quarantine');
    expect(job('merge')).not.toContain('quarantine');
  });
});
