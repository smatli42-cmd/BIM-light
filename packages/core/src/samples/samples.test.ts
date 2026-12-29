import { describe, expect, it } from 'vitest';
import { checkWalls } from '../check/walls.ts';
import { fixtureIssues } from '../fixture/check.ts';
import { checkIntegrity } from '../integrity/check.ts';
import { sequentialIds } from '../ids/index.ts';
import { modelCheck } from '../queries/check.ts';
import { knownFindings } from '../testing/known-findings.ts';
import { visibleWalls } from '../view/visible-walls.ts';
import { wallGeometry } from '../wall/geometry.ts';
import { allWalls } from '../wall/queries.ts';
import { buildSample, findSample, SAMPLES } from './index.ts';

const build = (key: string) => buildSample(findSample(key)!, sequentialIds());

describe('pokyn uživatele 2026-11-26: ukázky se postaví příkazy v aktuální verzi modelu', () => {
  for (const s of SAMPLES)
    it(`ukázka „${s.title}“ se postaví bez odmítnutého příkazu a bez porušení celistvosti (revize 43-2)`, () => {
      const m = buildSample(s, sequentialIds());
      expect(Object.keys(m.elements).length).toBeGreaterThan(0);
      // revize 43-2: žádná ukázka nesmí nechat model s porušenou celistvostí (visící odkazy, zdvojené díly).
      expect(checkIntegrity(m).map((i) => i.message)).toEqual([]);
      // navrh-zarizovaci-predmety 6: kontrola předmětů u stěny v ukázkách nehlásí nic planého.
      expect(fixtureIssues(m).map((i) => i.message)).toEqual([]);
      // revize 12-29: kontrola modelu mlčí, kromě vyjmenovaných ukázek.
      expect([...new Set(modelCheck.run(m, {}).map((i) => i.kind))].sort()).toEqual(knownFindings(s.key));
    });

  it('klíče ukázek jsou jedinečné, popis říká, co zkusit', () => {
    expect(new Set(SAMPLES.map((s) => s.key)).size).toBe(SAMPLES.length);
    for (const s of SAMPLES) expect(s.description.length).toBeGreaterThan(40);
  });

  it('Rodinný dům: 1.PP, 1.NP a 2.NP, rekonstrukce, otvory, kóty a značky; kontrola bez varování', () => {
    const m = build('dum');
    expect(
      Object.values(m.storeys)
        .map((s) => s.name)
        .sort(),
    ).toEqual(['1.NP', '1.PP', '2.NP']);
    const statuses = new Set(Object.values(m.elements).map((w) => w.status));
    expect([...statuses].sort()).toEqual(['demolished', 'existing', 'new']);
    expect(Object.values(m.openings).map((o) => o.status)).toEqual(
      expect.arrayContaining(['new', 'demolished']),
    );
    expect(Object.keys(m.dimensions).length).toBeGreaterThan(0);
    expect(Object.keys(m.wallTags).length).toBeGreaterThan(0);
    expect(checkWalls(m)).toEqual([]);
  });

  it('scéna Z10 vybouraný úsek: v plánovaném stavu je nová stěna napojená v přímce', () => {
    const m = build('z10-vybourani');
    const view = Object.values(m.views)[0]!;
    const vis = visibleWalls(m, view).model;
    for (const w of allWalls(vis)) {
      const g = wallGeometry(vis, w);
      expect([g.cuts.start.join, g.cuts.end.join]).toContain('straight');
    }
  });

  it('scéna Z10 kontrola: tři varování (překryv, nenapojený konec, krátká stěna)', () => {
    expect(
      checkWalls(build('z10-kontrola'))
        .map((i) => i.kind)
        .sort(),
    ).toEqual(['overlap', 'short', 'unconnected']);
  });
});
