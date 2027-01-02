// Popis, na co výšková kóta ukazuje (zkouška na webu 2. 1. 2027: u kaslíku stálo „stěna“).
import { describe, expect, it } from 'vitest';
import { sampleSession } from '../../testing/section-driver.ts';
import { refLabel } from './LevelDimSection.tsx';

describe('přání z praxe 2027-01-02 / kóty v řezu', () => {
  it('přání z praxe 2027-01-02 / kóty v řezu 2, 3: info box pojmenuje kaslík, hřeben, okap a trám', () => {
    const s = sampleSession('koty-v-rezu');
    const id = (category: string) => Object.values(s.model.elements).find((e) => e.category === category)!.id;
    const label = (elementId: string, edge: 'top' | 'bottom') =>
      refLabel(s, { kind: 'edge', elementId, edge });
    expect(label(Object.keys(s.model.beamBoxes)[0]!, 'bottom')).toBe('dno – kaslík na trám');
    expect(label(id('roof'), 'top')).toBe('hřeben – střecha');
    expect(label(id('roof'), 'bottom')).toBe('nejnižší hrana okapu – střecha');
    expect(label(id('beam'), 'top')).toBe('horní hrana – trám');
    expect(label(id('wall'), 'top')).toBe('horní hrana – stěna');
  });
});
