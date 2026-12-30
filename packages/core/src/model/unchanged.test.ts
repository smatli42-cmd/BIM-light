// Porovnání obsahu modelu (model/unchanged.ts).
import { expect, it } from 'vitest';
import { sameContent } from './unchanged.ts';

it('základ 6: záporná nula ze zrcadlení je stejný obsah jako nula ze souboru', () => {
  const turned = { rotation: -0, at: [{ x: 5, y: -0 }] };
  expect(sameContent(turned, JSON.parse(JSON.stringify(turned)))).toBe(true);
  expect(sameContent({ x: 0 }, { x: 1 })).toBe(false);
  expect(sameContent({ x: NaN }, { x: NaN })).toBe(true);
});
