// Výběr terénu (navrh-teren T1a): není prvek podlaží, proto ho drží stav rozhraní. Zruší ho Esc, výběr prvku
// i jiný nástroj, Del smaže pozemek jedním krokem Zpět.
import { buildSample, createGlobalId, findSample } from '@bim-light/core';
import { expect, it } from 'vitest';
import { handleKey } from '../interaction/keyboard.ts';
import { Session } from './session.ts';
import { selectTerrain, terrainSelected } from './terrain-ui.ts';

const key = (k: string) => ({ key: k, shift: false, ctrl: false, alt: false });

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
