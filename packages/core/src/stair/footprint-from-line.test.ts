// Stopa z čáry a migrace 74 → 75 (navrh-schodiste-2 část 8 „Migrace … musí dát stejnou kresbu“): rozvržení
// spočítané z uložené stopy se musí shodovat s dosavadním výpočtem z čáry – na všech ukázkách se schodištěm.
import { describe, expect, it } from 'vitest';
import { sequentialIds } from '../ids/index.ts';
import { resolveHeight } from '../model/height.ts';
import type { Model } from '../model/types.ts';
import { SCHEMA_VERSION } from '../model/types.ts';
import { buildSample, SAMPLES } from '../samples/index.ts';
import { stairSteps } from './calc.ts';
import { allStairs, stairGeometry } from './geometry.ts';
import { stairLayoutOrError, type StairLayout } from './layout.ts';
import { EXISTING_STAIR_RULES } from './library.ts';
import { centerPath } from './path.ts';
import { projectV74toV75 } from './project.ts';
import type { Stair } from './types.ts';

const N = 'navrh-schodiste-2';

/** Dosavadní výpočet rovnou z čáry (před K1a). */
function fromLine(m: Model, s: Stair): StairLayout | string {
  const type = m.stairTypes[s.typeId];
  if (!type) return 'typ';
  const h = resolveHeight(m, s.height);
  const rules = m.stairRules[type.rulesId];
  const steps = stairSteps(h.top - h.bottom, type.riserMax, type.treadMin, rules?.stepTarget ?? 630);
  return stairLayoutOrError(
    centerPath(s.points, s.lineAt, s.width),
    steps,
    s.width,
    s.landingDepth,
    h.bottom,
    {
      corners: s.corners,
      method: s.winderMethod,
      winderMin: rules?.winderMin ?? 130,
    },
  );
}

/** Čísla zaokrouhlená na tisíciny mm (dělení délky zóny dá jiné poslední bity než násobení b). */
const rounded = (v: unknown): unknown =>
  JSON.parse(
    JSON.stringify(v, (_k, x: unknown) => (typeof x === 'number' ? Math.round(x * 1000) / 1000 + 0 : x)),
  );

const shape = (l: StairLayout) =>
  rounded({
    runs: l.runs.map((r) => ({
      treads: r.treads,
      risers: r.risers,
      zStart: r.zStart,
      start: r.start,
      dir: r.dir,
      edges: r.edges,
      winders: r.winders,
      narrowest: r.narrowest,
    })),
    landings: l.landings,
    treads: l.treads,
    overflow: l.overflow > 0,
  });

const withStairs = SAMPLES.map((x) => x.key).filter(
  (key) =>
    allStairs(
      buildSample(
        SAMPLES.find((x) => x.key === key)!,
        sequentialIds(),
      ),
    ).length > 0,
);

describe(`${N} / 2.9: stopa z čáry – kresba dosavadních schodišť se nemění`, () => {
  it('ukázek se schodištěm je dost na to, aby test něco hlídal', () => {
    expect(withStairs.length).toBeGreaterThanOrEqual(8);
  });

  it.each(withStairs)(`${N} / 2.9: ukázka %s – rozvržení ze stopy = dosavadní výpočet z čáry`, (key) => {
    const m = buildSample(
      SAMPLES.find((x) => x.key === key)!,
      sequentialIds(),
    );
    // Zabíhavá schodiště měří od K1c b po tětivě (E8) – hlídá je s tolerancí winders-migrate.test.ts.
    const fit = (x: Stair) => x.footprintFrom === 'line' && x.division.going === 'fit';
    for (const s of allStairs(m).filter((x) => fit(x) && !x.corners.includes('winders'))) {
      const g = stairGeometry(m, s);
      const old = fromLine(m, s);
      if (typeof g === 'string' || typeof old === 'string')
        throw new Error(`${s.id}: ${String(g)} / ${String(old)}`);
      if (noted(m, s)) continue;
      expect(shape(g.layout), s.id).toEqual(shape(old));
    }
  });

  it(`${N} / 2.9: migrace 74 → 75 – schodiště bez stopy ji dostane výpočtem z čáry, stejnou jako nově vytvořené`, () => {
    const m = buildSample(
      SAMPLES.find((x) => x.key === 'schodiste-zabihave')!,
      sequentialIds(),
    );
    const strip = ({ footprint: _f, footprintFrom: _o, division: _d, steps: _s, ...rest }: Stair) => rest;
    const old = {
      ...m,
      schemaVersion: 74,
      stairs: Object.fromEntries(allStairs(m).map((s) => [s.id, strip(s)])),
      stairRules: Object.fromEntries(
        Object.values(m.stairRules)
          .filter((r) => r.key !== EXISTING_STAIR_RULES.key)
          .map(({ silent: _q, ...r }) => [r.id, r]),
      ),
    };
    const out = projectV74toV75(old as unknown as Record<string, unknown>) as unknown as Model;
    expect(SCHEMA_VERSION).toBeGreaterThanOrEqual(75);
    for (const s of allStairs(m).filter((x) => x.footprintFrom === 'line' && !noted(m, x))) {
      expect(rounded(out.stairs[s.id]?.footprint), s.id).toEqual(rounded(s.footprint));
      expect(out.stairs[s.id]).toMatchObject({ footprintFrom: 'line', division: s.division, steps: {} });
    }
    const quiet = Object.values(out.stairRules).filter((r) => r.silent);
    expect(quiet.map((r) => r.key)).toEqual([EXISTING_STAIR_RULES.key]);
    expect(Object.values(out.stairRules).filter((r) => !r.silent).length).toBe(3);
  });
});

/** Schodiště, kterému se po vytvoření změnila výška nebo typ: stopa zůstala (je pevná), výpočet z čáry by ji posunul. */
function noted(m: Model, s: Stair): boolean {
  const g = stairGeometry(m, s);
  const old = fromLine(m, s);
  if (typeof g === 'string' || typeof old === 'string') return false;
  return g.layout.runs.length !== old.runs.length || g.layout.treads.length !== old.treads.length;
}
