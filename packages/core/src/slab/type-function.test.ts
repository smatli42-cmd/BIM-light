// Zkušební stavby 2026-12-29 (docs/revize/2026-12-29-zkusebni-stavby.md): funkce desky po výměně typu.
import { describe, expect, it } from 'vitest';
import { vec } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import { fixture } from '../testing/fixture.ts';
import type { Slab } from './types.ts';

function setup(slabFunction?: string) {
  const f = fixture();
  const type = (name: string) => Object.values(f.model.slabTypes).find((t) => t.name === name)?.id;
  const [id] = f.run('slab.create', {
    storeyId: f.storeyId,
    typeId: type('ŽB základová deska 300'),
    rect: { a: vec(0, 0), b: vec(4000, 3000) },
    ...(slabFunction && { slabFunction }),
  });
  f.run('slab.update', { slabIds: [id], typeId: type('ŽB strop 250') });
  return f.model.elements[id as Id] as Slab;
}

describe('zkušební stavby 1-3: výměna typu desky', () => {
  it('základová deska změněná na strop je nosná deska', () => {
    expect(setup().slabFunction).toBe('structure');
  });

  it('ručně zvolená funkce zůstane', () => {
    expect(setup('ceiling').slabFunction).toBe('ceiling');
  });
});
