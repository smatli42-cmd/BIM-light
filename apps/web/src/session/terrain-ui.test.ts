// Výběr terénu (navrh-teren T1a): není prvek podlaží, proto ho drží stav rozhraní. Zruší ho Esc, výběr prvku
// i jiný nástroj, Del smaže pozemek jedním krokem Zpět; s vypnutým přepínačem neexistuje.
import { buildSample, createGlobalId, findSample } from '@bim-light/core';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import * as flags from '../flags.ts';
import { handleKey } from '../interaction/keyboard.ts';
import { Session } from './session.ts';
import { selectTerrain, terrainSelected } from './terrain-ui.ts';

const key = (k: string) => ({ key: k, shift: false, ctrl: false, alt: false });
let on = true;
beforeEach(() => void vi.spyOn(flags, 'flag').mockImplementation((n) => n === 'teren' && on));
afterEach(() => ((on = true), void vi.restoreAllMocks()));

const setup = () => new Session(buildSample(findSample('teren')!, () => createGlobalId()));

it('navrh-teren T1a / výběr: Esc a jiný nástroj ho zruší, Del smaže a Zpět vrátí', () => {
  const s = setup();
  selectTerrain(s);
  expect(terrainSelected(s)).toBe(true);
  handleKey(s, key('Escape'));
  expect(terrainSelected(s)).toBe(false);
  selectTerrain(s);
  s.setTool('wall');
  expect(terrainSelected(s)).toBe(false);
  selectTerrain(s);
  handleKey(s, key('Delete'));
  expect(s.model.site?.terrain).toBeUndefined();
  handleKey(s, { ...key('z'), ctrl: true });
  expect(s.model.site?.terrain).toBeDefined();
});

it('navrh-teren T1a / přepínač vypnutý: terén nejde vybrat a Del ho nesmaže', () => {
  on = false;
  const s = setup();
  selectTerrain(s);
  expect(terrainSelected(s)).toBe(false);
  handleKey(s, key('Delete'));
  expect(s.model.site?.terrain).toBeDefined();
});
