import { describe, expect, it } from 'vitest';
import { SCHEMA_VERSION } from '../model/types.ts';
import { projectV66toV67 } from './migrate-v66.ts';

describe('STAV-steny-tvar / migrace 66 → 67', () => {
  it('starší projekt projde beze změny (obrys je volitelný); schéma je aspoň 67', () => {
    const data = { elements: { a: { category: 'wall' } } };
    expect(projectV66toV67(data)).toEqual(data);
    expect(SCHEMA_VERSION).toBeGreaterThanOrEqual(67);
  });
});
