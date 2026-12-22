import { describe, expect, it } from 'vitest';
import { houseEditor } from '../draw-cache/house.ts';
import { frameBeams } from './generate.ts';
import { sequentialIds } from '../ids/index.ts';
import { generateFrame } from './generate.ts';

describe('fronta 21-1: krov, který vyšel stejně', () => {
  it('fronta 21-1: přepočet krovu beze změny vrátí tentýž model; změna rozteče trámy změní', () => {
    const m = houseEditor().editor.model;
    for (const f of Object.values(m.roofFrames)) {
      expect(frameBeams(m, f.id).length).toBeGreaterThan(0);
      expect(generateFrame(m, f, sequentialIds(7000))).toBe(m);
    }
    const f = Object.values(m.roofFrames)[0];
    if (!f) throw new Error('krov');
    const wider = { ...f, settings: { ...f.settings, spacing: f.settings.spacing + 150 } };
    const next = generateFrame(m, wider, sequentialIds(7000));
    expect(frameBeams(next, f.id).some((b) => m.elements[b.id] !== b)).toBe(true);
  });
});
