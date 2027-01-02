// Práce okna AI v programu je v záznamu kroků jako AI (docs/STAV-odolnost.md, záznam kroků 1).
import { buildSample, createCoreRegistry, findSample, sequentialIds, AiSession } from '@bim-light/core';
import { expect, it } from 'vitest';

it('STAV-odolnost / záznam kroků 1: sezení okna AI hlásí své příkazy pozorovateli', () => {
  const seen: string[] = [];
  const m = buildSample(findSample('zaznam-padu')!, sequentialIds());
  const ai = new AiSession(m, {
    ...{ registry: createCoreRegistry(), newId: sequentialIds(9), toolset: ['wall.move'] },
    watch: (kind, name) => void seen.push(`${kind} ${name}`),
  });
  const wallIds = Object.keys(m.elements).slice(0, 1);
  expect(ai.call('wall.move', { wallIds, vector: { x: 0, y: -100 } }).ok).toBe(true);
  expect(seen).toContain('command wall.move');
});
