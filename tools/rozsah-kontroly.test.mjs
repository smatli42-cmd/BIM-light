import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { CELA, CELA_SADA, decide, JADRO, missing, PLATNOST_H, safely } from './rozsah-kontroly.mjs';

const T = 'postup-ci-prepinace 10 / rozsah kontroly';
const ci = readFileSync('.github/workflows/ci.yml', 'utf8');
const job = (name) => ci.split(/\n {2}(?=[a-z0-9]+:\n)/).find((j) => j.startsWith(`${name}:`)) ?? '';

const TREE = 'a'.repeat(40);
const NOW = Date.parse('2027-01-02T10:00:00Z');
const run = (over = {}) => ({
  id: 10, number: 100, status: 'completed', conclusion: 'success', event: 'workflow_dispatch', branch: 'auto/a', tree: TREE, updated: '2027-01-02T09:50:00Z', url: 'u', ...over,
}); // prettier-ignore
const full = () =>
  CELA.map((name) => ({
    name,
    conclusion: 'success',
    steps: JADRO.includes(name) ? [{ name: CELA_SADA, conclusion: 'success' }] : [],
  }));
/** Úlohy zkráceného náhledu: prohlížeč přeskočený, v jádru neběžel krok s celou sadou. */
const preview = () => [
  ...full()
    .filter((j) => !j.name.startsWith('Testy v prohlížeči'))
    .map((j) => ({ ...j, steps: j.steps.map((s) => ({ ...s, conclusion: 'skipped' })) })),
  { name: 'Testy v prohlížeči ${{ matrix.shard }}/8', conclusion: 'skipped' },
];
const ask = (over = {}, jobs = full()) =>
  decide({ ref: 'refs/heads/auto/vlak-1', event: 'workflow_dispatch', tree: TREE, self: 99, now: NOW, runs: [run()], jobsOf: async () => jobs, ...over }); // prettier-ignore

describe(`${T}: kdy se shodný strom nekontroluje znovu`, () => {
  it(`${T}: tentýž strom po celé zelené kontrole auto/ se vynechá a shrnutí řekne proč`, async () => {
    const d = await ask();
    expect(d.rezim).toBe('vynechat');
    expect(d.text).toMatch(/Vynechané.*aaaaaaaaaaaa.*prošel v běhu \[100\].*auto\/a/);
  });

  it(`${T}: jiný strom = celá kontrola, i když má větev stejné jméno`, async () => {
    const d = await ask({ runs: [run({ branch: 'auto/vlak-1', tree: 'b'.repeat(40) })] });
    expect(d.rezim).toBe('plna');
  });

  it.each(['', 'aaaa', 'undefined'])(`${T}: nejasný otisk stromu „%s“ = celá kontrola`, async (tree) => {
    expect((await ask({ tree, runs: [run({ tree })] })).rezim).toBe('plna');
  });

  it(`${T}: náhled za celou kontrolu neplatí, ani když ho někdo pošle pod jménem auto/`, async () => {
    expect((await ask({ runs: [run({ branch: 'nahledy/a' })] })).rezim).toBe('plna');
    expect((await ask({}, preview())).rezim).toBe('plna');
    // Prohlížeč proběhl, jádro ale jen zkráceně.
    const half = full().map((j) => ({ ...j, steps: j.steps.map((s) => ({ ...s, conclusion: 'skipped' })) }));
    const d = await ask({}, half);
    expect(d.rezim).toBe('plna');
    expect(d.text).toContain('nebyl celá kontrola');
  });

  it(`${T}: běh, který sám kontrolu vynechal, není důkaz pro další`, async () => {
    const skipped = full().map((j) => (j.name === 'Hlídač změn' ? j : { ...j, conclusion: 'skipped' }));
    expect((await ask({}, skipped)).rezim).toBe('plna');
  });

  it.each(['failure', 'cancelled', 'timed_out', 'skipped', null])(
    `${T}: kontrola s výsledkem „%s“ neplatí`,
    async (conclusion) => {
      expect((await ask({ runs: [run({ conclusion })] })).rezim).toBe('plna');
    },
  );

  it(`${T}: spadne-li týž strom po dřívější zelené, zelené se nevěří`, async () => {
    const runs = [run(), run({ id: 11, conclusion: 'failure' })];
    expect((await ask({ runs })).rezim).toBe('plna');
    expect((await ask({ runs: runs.reverse() })).rezim).toBe('plna');
  });

  it(`${T}: spadlá nebo chybějící úloha = celá kontrola, i když je běh označený zelený`, async () => {
    for (const name of CELA) {
      expect(missing(full().filter((j) => j.name !== name))).toBe(name);
      const jobs = full().map((j) => (j.name === name ? { ...j, conclusion: 'failure' } : j));
      expect((await ask({}, jobs)).rezim).toBe('plna');
    }
  });

  it(`${T}: souběh – dvě větve s týmž stromem se zkontrolují obě, dokud první neskončí`, async () => {
    const active = run({ status: 'in_progress', conclusion: null });
    expect((await ask({ runs: [active] })).rezim).toBe('plna');
    // Vlastní běh větve se za důkaz nepočítá.
    expect((await ask({ runs: [run({ id: 99 })] })).rezim).toBe('plna');
  });

  it(`${T}: souběh – main se mezitím posunul, přeskládaná větev má jiný strom a kontroluje se celá`, async () => {
    const d = await ask({ tree: 'c'.repeat(40), runs: [run(), run({ id: 12, branch: 'auto/b', tree: 'd'.repeat(40) })] }); // prettier-ignore
    expect(d.rezim).toBe('plna');
  });

  it(`${T}: stará zelená a zelená z pull requestu (i cizího) neplatí`, async () => {
    const old = new Date(NOW - PLATNOST_H * 3_600_000).toISOString();
    expect((await ask({ runs: [run({ updated: old })] })).rezim).toBe('plna');
    expect((await ask({ runs: [run({ updated: undefined })] })).rezim).toBe('plna');
    expect((await ask({ runs: [run({ event: 'pull_request' })] })).rezim).toBe('plna');
  });
});

it(`${T}: výpadek GitHubu při dotazu = celá kontrola`, async () => {
  const jobsOf = async () => {
    throw new Error('HTTP 502\npodrobnosti');
  };
  const d = await safely(ask({ jobsOf }));
  expect(d.rezim).toBe('plna');
  expect(d.text).toContain('HTTP 502');
});

describe(`${T}: kdo smí co`, () => {
  it.each([
    ['refs/heads/main', 'push'],
    ['refs/heads/prace', 'push'],
    ['refs/heads/prace', 'workflow_dispatch'],
    ['refs/heads/nahled', 'push'],
    ['refs/pull/1/merge', 'pull_request'],
    ['refs/heads/nahledy/a', 'workflow_dispatch'],
    ['refs/heads/auto/', 'push'],
  ])(`${T}: %s (%s) má vždy celou kontrolu`, async (ref, event) => {
    expect((await ask({ ref, event })).rezim).toBe('plna');
  });

  it(`${T}: zkrácený je jen náhled po pushi; nikdy se nevynechá celý`, async () => {
    const d = await ask({ ref: 'refs/heads/nahledy/a', event: 'push' });
    expect(d.rezim).toBe('nahled');
    expect(d.text).toContain('Vynechané');
  });
});

describe(`${T}: ci.yml`, () => {
  it(`${T}: seznam celé kontroly odpovídá úlohám a dílům v ci.yml`, () => {
    expect(job('static')).toContain('name: Statické kontroly');
    expect(job('guard')).toContain('name: Hlídač změn');
    expect(job('unit')).toContain('name: Testy jádra ${{ matrix.shard }}/4');
    expect(job('unit')).toContain('shard: [1, 2, 3, 4]');
    expect(job('e2e')).toContain('name: Testy v prohlížeči ${{ matrix.shard }}/8');
    expect(job('e2e')).toContain('shard: [1, 2, 3, 4, 5, 6, 7, 8]');
    expect(CELA).toHaveLength(2 + 4 + 8);
  });

  it(`${T}: celou sadu jádra přeskočí jen náhled a dotčené testy běží vlastním krokem`, () => {
    const steps = job('unit').split(/\n {6}- /);
    const whole = steps.find((s) => s.includes(`name: ${CELA_SADA}\n`));
    expect(whole).toContain("if: needs.plan.outputs.rezim != 'nahled'");
    expect(whole).toContain('run: npm test -- --shard=${{ matrix.shard }}/4');
    const some = steps.find((s) => s.includes('DOTCENE_TESTY'));
    expect(some).toContain("if: needs.plan.outputs.rezim == 'nahled'");
  });

  it(`${T}: nerozhodne-li úloha rozsahu (chyba, výpadek), běží všechno; hlídač změn na ni nečeká`, () => {
    expect(job('plan')).toContain('actions: read');
    expect(job('plan')).not.toContain('write');
    expect(job('plan')).toContain(
      "if: startsWith(github.ref, 'refs/heads/auto/') || startsWith(github.ref, 'refs/heads/nahledy/')",
    );
    for (const name of ['static', 'unit', 'e2e']) {
      expect(job(name)).toContain('needs: [plan]');
      expect(job(name)).toContain("!cancelled() && needs.plan.outputs.rezim != 'vynechat'");
    }
    expect(job('guard')).not.toContain('plan');
  });

  it(`${T}: sloučit jde po celé zelené kontrole, nebo po vynechané se vším přeskočeným a zeleným hlídačem`, () => {
    const merge = job('merge');
    expect(merge).toContain("needs.guard.result == 'success' &&");
    expect(merge).toContain(
      "((needs.static.result == 'success' && needs.unit.result == 'success' && needs.e2e.result == 'success') ||",
    );
    expect(merge).toContain(
      "(needs.plan.result == 'success' && needs.plan.outputs.rezim == 'vynechat' && needs.static.result == 'skipped' &&",
    );
    expect(merge).toContain("needs.unit.result == 'skipped' && needs.e2e.result == 'skipped'))");
    expect(job('web')).not.toContain('vynechat');
  });
});
