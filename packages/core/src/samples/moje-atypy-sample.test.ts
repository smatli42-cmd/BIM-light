// Scéna Moje atypy (A5b akceptační list): linka se soklem a šatní skříň, bez chyb; obojí jde zabalit do knihovny.
import { expect, it } from 'vitest';
import { assemblyPackage, atypPackage } from '../atyp-library/index.ts';
import { sequentialIds } from '../ids/index.ts';
import { checkIntegrity } from '../integrity/index.ts';
import { buildSample, findSample } from './index.ts';

it('A5b akceptační list / ukázka: linka (3 kusy + sokl) a šatní skříň Š01 jdou uložit do Moje atypy', () => {
  const m = buildSample(findSample('moje-atypy')!, sequentialIds());
  const a = Object.values(m.furnitureAssemblies ?? {})[0]!;
  const w = Object.values(m.cabinets).find((c) => c.mark === 'Š01')!;
  expect(a.memberIds).toHaveLength(3);
  expect(Object.keys(assemblyPackage(m, a.id).model.cabinets)).toHaveLength(4);
  expect(Object.keys(atypPackage(m, w.id).model.cabinets)).toHaveLength(1);
  expect(checkIntegrity(m)).toEqual([]);
});
