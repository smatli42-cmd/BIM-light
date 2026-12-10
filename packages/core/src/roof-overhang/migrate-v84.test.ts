// Fronta připomínek PR1209-2 (2026-12-10): „dřevěná vrstva je pod celou střechou, ve skladbě není“ – výchozí
// podbití 20 mm (P2) v uloženém projektu. Po otevření zmizí; podbití, které uživatel změnil, zůstane.
import { describe, expect, it } from 'vitest';
import { sequentialIds } from '../ids/index.ts';
import { createEmptyProject } from '../model/create.ts';
import { defaultOverhang } from './library.ts';
import { projectV84toV85 } from './migrate-v84.ts';

const K = 'fronta-pripominek PR1209-2, migrace 84 → 85';
type Obj = Record<string, unknown>;

/** Projekt verze 84 s typy střech, které mají výchozí podbití z knihovny (Dřevo 20 mm rovnoběžně). */
function old(): Obj {
  const m = JSON.parse(JSON.stringify(createEmptyProject(sequentialIds()))) as Obj;
  const wood = Object.values(m['materials'] as Record<string, Obj>).find((x) => x['name'] === 'Dřevo')!;
  const types = m['roofTypes'] as Record<string, Obj>;
  for (const t of Object.values(types)) t['overhang'] = defaultOverhang(wood['id'] as string);
  m['schemaVersion'] = 84;
  return m;
}

const typesOf = (d: Obj) => Object.values(d['roofTypes'] as Record<string, Obj>);
const overhangOf = (t: Obj) => t['overhang'] as Obj;

describe(K, () => {
  it(`${K}: výchozí podbití okapu i štítu zmizí, hranice přesahu zůstane`, () => {
    const after = projectV84toV85(old());
    for (const t of typesOf(after)) expect(overhangOf(t)).toEqual({ offset: 0, eave: null, gable: null });
  });

  it(`${K}: podbití změněné uživatelem (tloušťka, poloha, materiál) zůstane`, () => {
    const before = old();
    const [a, b] = typesOf(before) as [Obj, Obj];
    overhangOf(a)['eave'] = { ...(overhangOf(a)['eave'] as Obj), thickness: 25 };
    overhangOf(b)['eave'] = { ...(overhangOf(b)['eave'] as Obj), placement: 'horizontal' };
    const after = typesOf(projectV84toV85(before));
    expect(overhangOf(after[0]!)['eave']).toMatchObject({ thickness: 25 });
    expect(overhangOf(after[0]!)['gable']).toBeNull();
    expect(overhangOf(after[1]!)['eave']).toMatchObject({ placement: 'horizontal' });
  });

  it(`${K}: projekt bez přesahu u typu se nezmění`, () => {
    const m = JSON.parse(JSON.stringify(createEmptyProject(sequentialIds()))) as Obj;
    expect(projectV84toV85(m)).toEqual(m);
  });
});
