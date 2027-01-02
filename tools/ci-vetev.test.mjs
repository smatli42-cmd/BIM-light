import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { branchTarget, previewSlug } from './ci-vetev.mjs';
import { releaseProblems } from './hlidac-zmen.mjs';
import { pickAsset, pickRun } from './pages-pick.mjs';

const T = 'postup-ci-prepinace / větve';
const ci = readFileSync('.github/workflows/ci.yml', 'utf8');
const pages = readFileSync('.github/workflows/pages.yml', 'utf8');
const train = readFileSync('.github/workflows/vlak.yml', 'utf8');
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
    expect(ci).toContain("branches: [main, nahled, prace, 'nahledy/**']");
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
    expect(merge).toContain('needs: [plan, static, guard, unit, e2e]');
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
    expect(pages).toContain("branches: [main, nahled, prace, 'nahledy/**']");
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

describe('postup-ci-prepinace 9: společný vlak ve workflow', () => {
  const R = 'postup-ci-prepinace 9';

  it(`${R}: větve auto/ spouští jen vlak (ne push do CI), vlaky samotné ho nespouští`, () => {
    expect(ci).not.toContain("'auto/**'");
    expect(train).toContain("branches: ['auto/**', '!auto/vlak-*']");
    expect(train).toContain('node tools/vlak.mjs "$CALLER"');
  });

  it(`${R}: běžící vlak se neruší, konec běhu i rozvrh pustí další, takže nic nevisí`, () => {
    expect(train).toContain('cancel-in-progress: false');
    expect(train).toContain('schedule:');
    expect(job('next')).toContain('needs: [plan, static, guard, unit, e2e, merge]');
    expect(job('next')).toContain('always()');
    expect(job('next')).toContain('gh workflow run vlak.yml --ref main -f skonceny=');
  });

  it(`${R}: přepsaný nebo stažený cestující se do main nedostane; chyba vlaku nenechá větev bez CI`, () => {
    const merge = job('merge');
    expect(merge.indexOf('tools/vlak.mjs --cestujici')).toBeLessThan(
      merge.indexOf('git push origin "$GITHUB_SHA:refs/heads/main"'),
    );
    expect(merge).toContain("steps.push.outputs.pushed == ''");
    expect(train).toContain('elif ! node tools/vlak.mjs "$CALLER"; then alone; exit 1');
  });

  it(`${R}: vlak sám main neposouvá a nesahá na prace ani nahledy`, () => {
    expect(train).not.toMatch(/git push|refs\/heads\/main|prace|nahled/);
  });
});

describe('postup-ci-prepinace 8: pracovní verze (větev prace)', () => {
  const R = 'postup-ci-prepinace 8';
  /** Krok pages.yml podle názvu. */
  const step = (name) => pages.split(/\n {6}- /).find((s) => s.includes(`name: ${name}`)) ?? '';

  it(`${R}: větev prace jde do …/prace/, projde všemi kontrolami včetně e2e a hlídače`, () => {
    expect(branchTarget('prace')).toEqual({
      kind: 'prace',
      base: '/BIM-light/prace/',
      artifact: 'web-prace',
    });
    expect(branchTarget('prace/x')).toBeNull();
    expect(job('e2e')).not.toContain('prace');
    expect(job('web')).toContain("github.ref == 'refs/heads/prace'");
    expect(job('guard')).toContain("continue-on-error: ${{ github.ref == 'refs/heads/main' }}");
    expect(job('guard')).toContain('--prace HEAD');
  });

  it(`${R}: sestavení se bere z trvalého vydání, ne z artefaktu, který po 90 dnech vyprší`, () => {
    expect(job('keep')).toContain("github.ref == 'refs/heads/prace' && needs.web.result == 'success'");
    expect(job('keep')).toContain('gh release upload pracovni-verze');
    const s = step('Pracovní verze (větev prace)');
    expect(s).toContain('gh release download pracovni-verze');
    expect(s).not.toContain('actions/artifacts');
    const a = (name, state = 'uploaded') => ({ name, state });
    expect(pickAsset([a('web-prace-9.tgz'), a('web-prace-12.tgz'), a('jiny-99.tgz')])).toBe(
      'web-prace-12.tgz',
    );
    expect(pickAsset([a('web-prace-9.tgz'), a('web-prace-12.tgz', 'starter')])).toBe('web-prace-9.tgz');
    expect(pickAsset([])).toBeNull();
  });

  it(`${R}: bez větve prace nasazení proběhne jako dosud`, () => {
    const s = step('Pracovní verze (větev prace)');
    const first = s.slice(0, s.indexOf('gh api'));
    expect(first).toContain('git ls-remote --heads origin refs/heads/prace');
    expect(first).toContain('exit 0');
  });

  it(`${R}: oprava v pracovní verzi nesmí změnit formát dat`, () => {
    const types = 'export const SCHEMA_VERSION = 186;';
    const list = (...n) => `readonly schema: number;\n[${n.map((x) => `{ number: 1, schema: ${x} }`)}]`;
    expect(releaseProblems(types, list(180, 186))).toEqual([]);
    expect(releaseProblems(types, list(186, 190))).toHaveLength(1);
    expect(releaseProblems(types, list())).toHaveLength(1);
  });
});
