import { describe, expect, it } from 'vitest';
import { houseEditor } from '../draw-cache/house.ts';
import { dormerElements, dormerHoles } from './generate.ts';
import { sequentialIds } from '../ids/index.ts';
import { generateDormer } from './generate.ts';

describe('fronta 23-1: vikýř, který vyšel stejně', () => {
  it('fronta 23-1: přepočet vikýře beze změny vrátí tentýž model; širší vikýř díly změní', () => {
    const m = houseEditor().editor.model;
    const d = Object.values(m.dormers)[0];
    if (!d) throw new Error('vikýř');
    expect(generateDormer(m, d, sequentialIds(7000))).toBe(m);
    const wide = { ...d, settings: { ...d.settings, width: d.settings.width + 200 } };
    const next = generateDormer(m, wide, sequentialIds(7000));
    const parts = [...dormerElements(next, d.id), ...dormerHoles(next, d.id)];
    expect(parts.some((p) => (m.elements[p.id] ?? m.slabOpenings[p.id]) !== p)).toBe(true);
  });
});
