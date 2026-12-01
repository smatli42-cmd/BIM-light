import { describe, expect, it } from 'vitest';
import { projectV65toV66 } from './migrate-v65.ts';

describe('STAV-steny-tvar / migrace 65 → 66', () => {
  it('starší projekt projde beze změny (lichoběžník je volitelný)', () => {
    const data = { elements: { a: { category: 'wall' } }, wallTypes: {} };
    expect(projectV65toV66(data)).toEqual(data);
  });
});
