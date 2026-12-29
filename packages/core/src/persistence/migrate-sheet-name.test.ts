// Převod 195 → 196 (revize 2026-12-29): hotový výkres se po vydání nepřejmenuje.
import { expect, it } from 'vitest';
import { keepSheetNames } from './migrate-sheet-name.ts';

const T = 'postup-ci-prepinace 8';
const table = { source: { kind: 'schedule', id: 't' } };
const plan = { source: { kind: 'view', id: 'v' } };
const file = (sheets: Record<string, unknown>) => ({ schedules: { t: { name: 'Výkaz stěn' } }, sheets });

it(`${T}: výkres s tabulkou položenou před půdorysem si nechá název, pod kterým ho vydání 2 tisklo`, () => {
  const old = file({
    a: { drawings: [table, plan] },
    b: { drawings: [plan, table] },
    c: { drawings: [table] },
  });
  const now = keepSheetNames(old);
  expect(now).toEqual(file({ ...old.sheets, a: { name: 'Výkaz stěn', drawings: [table, plan] } }));
  expect(keepSheetNames(now)).toBe(now);
});

it(`${T}: zadaný název ani projekt bez výkresů převod nemění`, () => {
  const named = file({ a: { name: 'Půdorys přízemí', drawings: [table, plan] } });
  expect(keepSheetNames(named)).toBe(named);
  expect(keepSheetNames({ schedules: {} })).toEqual({ schedules: {} });
});
