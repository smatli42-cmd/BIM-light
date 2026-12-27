// Mechanismus převodů od vydání 1 (docs/postup-ci-prepinace.md 8): že hlídač zahozená a přejmenovaná data opravdu
// najde. Skutečná vydání kontroluje tools/vydani-prevody.test.mjs; tady se vydání jen napodobí v paměti.
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { loadCore } from './format-jadro.mjs';
import { shapeChanges, shapeOf } from './format-tvar.mjs';
import {
  badReasons,
  checkFixture,
  fixturesOf,
  pack,
  pickSamples,
  unexplained,
  unpack,
} from './format-vzory.mjs';
import { releaseProblem, withRelease } from './vydani.mjs';

const T = 'postup-ci-prepinace 8 / převody od vydání 1';
const core = await loadCore();
const shape = shapeOf();
const same = { before: shape, now: shape };
const build = (key) => core.buildSample(core.findSample(key), core.sequentialIds());
const files = fixturesOf(core, {
  linka: build('pult-knihovna'),
  tvary: build('tvary3d'),
  sestava: build('moje-atypy'),
});
const V = core.SCHEMA_VERSION;

/** Soubor projektu o verzi starší, jak by ho uložilo minulé vydání. */
const older = (text) => text.replace(`"schemaVersion":${V}`, `"schemaVersion":${V - 1}`);
const project = older(files['projekt-linka.bim']);
const open = (step, shapes = same) =>
  checkFixture(core, 'projekt-linka.bim', project, shapes, { draw: false, steps: { [V - 1]: step } });
/** Krok, který u každé skříně udělá `change`. */
const cabinets = (change) => (data) => ({
  ...data,
  cabinets: Object.fromEntries(Object.entries(data.cabinets).map(([id, c]) => [id, change(c)])),
});

describe(`${T}: vzorové soubory`, () => {
  it(`${T}: projekt, šablona, atypy, výběr, předmět i zobrazení se otevřou beze změny dat a vykreslí`, () => {
    expect(Object.keys(files).sort()).toEqual([
      'atyp-sestava.json',
      'atyp-skrin.json',
      'predmet.json',
      'projekt-linka.bim',
      'projekt-sestava.bim',
      'projekt-tvary.bim',
      'sablona.bimtpl',
      'vyber.bimmod',
      'zobrazeni.json',
    ]);
    for (const [name, text] of Object.entries(files))
      expect(checkFixture(core, name, text, same), name).toEqual({ errors: [], changes: [] });
    expect(unpack(pack(project))).toBe(project);
  });

  it(`${T}: o verzi starší soubor bez změny formátu projde`, () => {
    expect(open((d) => d)).toEqual({ errors: [], changes: [] });
  });

  it(`${T}: data, která krok zahodí nebo změní, se najdou a chtějí důvod`, () => {
    const { changes } = open(cabinets(({ angle: _a, ...c }) => ({ ...c, name: 'jiný' })));
    expect(changes.map((c) => c.path)).toEqual(
      expect.arrayContaining(['cabinets.*.angle', 'cabinets.*.name']),
    );
    const reasons = [{ verze: V, cesta: 'cabinets.*.angle', duvod: 'zahozeno: zkouška' }];
    const left = unexplained(changes, reasons, { schema: V - 1 }, V).map((c) => c.path);
    expect(left).not.toContain('cabinets.*.angle');
    expect(left).toContain('cabinets.*.name');
    // Důvod z doby před vydáním na soubory vydání neplatí.
    expect(unexplained(changes, reasons, { schema: V }, V)).toHaveLength(changes.length);
  });

  it(`${T}: přejmenované pole bez převodu nesedí s dnešním formátem`, () => {
    const now = Object.fromEntries(
      Object.entries(shape).map(([p, v]) => [p === 'cabinets.*.angle' ? 'cabinets.*.sirka' : p, v]),
    );
    const paths = shapeChanges(shape, now).map((c) => c.path);
    expect(paths).toEqual(['cabinets.*.angle', 'cabinets.*.sirka']);
    const { errors } = open((d) => d, { before: shape, now });
    expect(errors).toEqual([
      'projekt-linka.bim: cabinets.*.angle – program toto pole nezná',
      'projekt-linka.bim: cabinets.*.sirka – chybí povinné pole',
    ]);
  });

  it(`${T}: porušený odkaz a pád převodu jsou chyba`, () => {
    expect(open((d) => ({ ...d, materials: {} })).errors.length).toBeGreaterThan(0);
    expect(open(() => undefined.x).errors.join()).toContain('Převod na novou verzi selhal');
  });

  it(`${T}: důvod musí říct převedeno, doplněno, nebo zahozeno a proč`, () => {
    const r = (duvod) => ({ verze: V, cesta: 'a', duvod });
    expect(badReasons([r('převedeno: na a.b'), r('zahozeno: nikdo nepoužívá')])).toEqual([]);
    expect(
      badReasons([r('zahozeno:'), r('ok'), r(undefined), { ...r('doplněno: nulou'), cesta: '' }]),
    ).toHaveLength(4);
  });

  it(`${T}: ukázky se vybírají podle pokrytí polí`, () => {
    const s = (...x) => new Set(x);
    const seen = { a: s(1, 2, 3), b: s(1, 2), c: s(4, 5), d: s(5) };
    expect(pickSamples(seen, { min: 1 }).map((p) => p.key)).toEqual(['a', 'c']);
    expect(pickSamples(seen, { min: 3 }).map((p) => p.key)).toEqual(['a']);
  });
});

describe(`${T}: tvar formátu z typů`, () => {
  const dir = mkdtempSync(join(tmpdir(), 'bim-light-tvar-'));
  afterAll(() => rmSync(dir, { recursive: true, force: true }));
  const of = (name, body) => {
    const file = join(dir, `${name}.ts`).replaceAll('\\', '/');
    writeFileSync(
      file,
      `interface Part { readonly id: string; readonly next?: Part }\nexport interface Model { ${body} }`,
    );
    return shapeOf(file);
  };
  const A = `readonly parts: Readonly<Record<string, Part & { a: number; kind: 'x' | 'y'; b?: string }>>;`;

  it(`${T}: nové nepovinné pole a nová hodnota nevadí, zaniklé, zúžené a nově povinné pole ano`, () => {
    const before = of('a', A);
    const changes = (name, from, to) =>
      shapeChanges(before, of(name, A.replace(from, to))).map((c) => c.path);
    expect(changes('b', 'b?: string', `b?: string; c?: number; d?: { e: number }`)).toEqual([]);
    expect(changes('c', `'y'`, `'y' | 'z'`)).toEqual([]);
    expect(changes('d', 'a: number; ', '')).toEqual(['parts.*.a']);
    expect(changes('e', ` | 'y'`, '')).toEqual(['parts.*.kind']);
    expect(changes('f', 'b?:', 'b:')).toEqual(['parts.*.b']);
    expect(changes('g', 'b?: string', 'b?: string; c: number')).toEqual(['parts.*.c']);
  });
});

describe(`${T}: zápis vydání`, () => {
  it(`${T}: vydání se připíše na konec seznamu, čísla jdou po sobě`, () => {
    const empty = 'x\nexport const RELEASES: readonly Release[] = [];\ny';
    const one = withRelease(empty, { number: 1, date: '2026-12-30', schema: 186, display: 18 });
    const two = withRelease(one, { number: 2, date: '2027-01-20', schema: 190, display: 19 });
    expect(two.split('\n')).toEqual([
      'x',
      'export const RELEASES: readonly Release[] = [',
      `  { number: 1, date: '2026-12-30', schema: 186, display: 18 },`,
      `  { number: 2, date: '2027-01-20', schema: 190, display: 19 },`,
      '];',
      'y',
    ]);
    expect(releaseProblem([], 1, '2026-12-30')).toBeNull();
    expect(releaseProblem([], 2, '2026-12-30')).toContain('číslo 1');
    expect(releaseProblem([{ number: 1 }], 2, '30. 12.')).toContain('RRRR-MM-DD');
  });
});
