// Obrys profilu zadaný přímo body má stejná pravidla jako obrys z kresby (revize 2026-12-24 RN-13).
import { describe, expect, it } from 'vitest';
import { fixture } from '../testing/fixture.ts';

describe('STAV-editor-2d Rozhodl Code 50: obrys profilu zadaný body', () => {
  it('základ 6: křížící se obrys profile.create odmítne', () => {
    const f = fixture();
    const points = [
      { x: 0, y: 0 },
      { x: 40, y: 40 },
      { x: 40, y: 0 },
      { x: 0, y: 40 },
    ];
    expect(f.editor.execute('profile.create', { name: 'Křížený', contour: { points } }).ok).toBe(false);
  });
  it('základ 6: obrys s nulovou plochou profile.create odmítne', () => {
    const f = fixture();
    const points = [
      { x: 0, y: 0 },
      { x: 40, y: 0 },
      { x: 80, y: 0 },
    ];
    expect(f.editor.execute('profile.create', { name: 'Čára', contour: { points } }).ok).toBe(false);
  });
});
