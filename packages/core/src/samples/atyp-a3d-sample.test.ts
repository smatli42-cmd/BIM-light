// Scéna a3d (navrh-atyp-a3d kap. 7): pult recepce – ohýbaná deska podle obrysu pracovní desky a lamely.
import { expect, it } from 'vitest';
import { cabinetParts } from '../cabinet/parts.ts';
import { sequentialIds } from '../ids/index.ts';
import { checkIntegrity } from '../integrity/index.ts';
import { buildSample, findSample } from './index.ts';

it('navrh-atyp-a3d 7 / ukázka a3d: pult recepce – tři kusy čela a 103 lamel 27 × 13 délky 585', () => {
  const m = buildSample(findSample('a3d')!, sequentialIds());
  const p1 = Object.values(m.cabinets ?? {})[0]!;
  const rows = cabinetParts(m, p1);
  const celo = rows.filter((r) => r.name.startsWith('čelo pultu'));
  expect(celo.map((r) => Math.round(r.length))).toEqual([550, 1571, 2000]);
  expect(celo[1]!.note).toContain('R 1000 / 90°');
  const slats = rows.find((r) => r.name === 'lamely čela – lamela')!;
  expect(slats.count).toBe(103);
  expect(slats.length).toBe(585);
  expect(checkIntegrity(m)).toEqual([]);
});
