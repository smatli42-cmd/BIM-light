// Scéna a3b (navrh-atyp-nabytek-2 kap. 5 A3 body 2–4): knihovna s tvarovanou bočnicí, policemi s hranou R3
// a tvarovaným soklem s pokosy.
import { expect, it } from 'vitest';
import { cabinetParts } from '../cabinet/parts.ts';
import { sequentialIds } from '../ids/index.ts';
import { checkIntegrity } from '../integrity/index.ts';
import { buildSample, findSample } from './index.ts';

it('navrh-atyp-nabytek-2 A3b / ukázka a3b: bočnice z obrysu, police R3, sokl po třech stranách', () => {
  const m = buildSample(findSample('a3b')!, sequentialIds());
  const a31 = Object.values(m.cabinets ?? {})[0]!;
  const notes = cabinetParts(m, a31).map((r) => r.note);
  expect(notes).toContain('tvar dle výkresu');
  expect(notes.filter((n) => n === 'hrana: R3 (přední)').length).toBeGreaterThan(0);
  expect(notes.filter((n) => n.startsWith('profil Sokl tvarovaný'))).toHaveLength(3);
  expect(checkIntegrity(m)).toEqual([]);
});
