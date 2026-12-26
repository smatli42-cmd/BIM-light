// Scéna tvary-profilu (docs/STAV-nabytek-atyp.md „Skutečné tvary profilů a kování“): každý druh úchytky, rámová
// dvířka s profilem, nohy z jeklu, trubky a úhelníku, háčky a kolečka; počet ploch zůstává malý kvůli 3D.
import { expect, it } from 'vitest';
import { cabinetHandles } from '../cabinet/handles.ts';
import { cabinetSolids } from '../cabinet/solids.ts';
import { sequentialIds } from '../ids/index.ts';
import { checkIntegrity } from '../integrity/index.ts';
import { buildSample, findSample } from './index.ts';

const P = 'STAV-nabytek-atyp / skutečné tvary';

it(`${P} 5: ukázka tvary-profilu má všechny druhy tvarů a únosný počet ploch`, () => {
  const m = buildSample(findSample('tvary-profilu')!, sequentialIds());
  expect(checkIntegrity(m)).toEqual([]);
  const of = (mark: string) => Object.values(m.cabinets).find((c) => c.mark === mark)!;
  const handles = ['K1', 'K2', 'K3', 'K4'].map((k) => cabinetHandles(of(k), m)[0]!);
  expect(handles.map((h) => (h.custom ? 'vlastní' : h.kind))).toEqual(['bar', 'knob', 'edge', 'vlastní']);
  for (const mark of ['D1', 'D2'])
    expect(cabinetSolids(m, of(mark)).some((x) => x.creases?.length)).toBe(true);
  const forms = ['S1', 'S2', 'S3', 'L1'].map((k) =>
    cabinetSolids(m, of(k)).some((x) => x.bulk !== undefined),
  );
  // Úhelník dutinu nemá, svůj průřez kreslil z konvexních kusů už dřív.
  expect(forms).toEqual([true, true, false, true]);
  const kinds = ['P1', 'P2', 'V1'].flatMap((k) => (of(k).fittings ?? []).map((x) => x.kind));
  expect(new Set(kinds)).toEqual(new Set(['caster', 'foot', 'hook', 'mirrorClip', 'bracket', 'hangerRail']));
  const faces = Object.values(m.cabinets).map((c) =>
    cabinetSolids(m, c).reduce((s, x) => s + x.faces.length, 0),
  );
  expect(Math.max(...faces)).toBeLessThan(2000);
});
