// Pole umístění předmětu bez účinku se neukáže a panel řekne proč (kontrola panelu 2026-12-29).
import type { Item } from '@bim-light/core';
import { expect, it } from 'vitest';
import { placeLimits } from './place-limits.ts';

const shown = (mount: unknown) => {
  const { why, ...has } = placeLimits({ mount } as Item);
  return [Object.keys(has).filter((k) => has[k as keyof typeof has]), why !== null];
};

it('STAV-nabytek / kontrola panelu: natočení, výška a zrcadlení jen tam, kde mají účinek', () => {
  expect(shown(undefined)).toEqual([['rotation', 'elevation', 'mirrored'], false]);
  expect(shown({ kind: 'slot' })).toEqual([[], true]);
  expect(shown({ kind: 'between' })).toEqual([['elevation', 'mirrored'], true]);
  expect(shown({ kind: 'face', side: 'top' })).toEqual([['rotation', 'mirrored'], true]);
  expect(shown({ kind: 'face', side: 'front' })).toEqual([['elevation', 'mirrored'], true]);
});
