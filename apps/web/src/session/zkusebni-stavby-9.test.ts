// Zkušební stavba 9: sada výkresů domu (docs/revize/2026-12-30-vykresy.md).
import { describe, expect, it } from 'vitest';
import { mayDelete } from './ask-on-sheets.ts';
import { Session } from './session.ts';

const created = (r: ReturnType<Session['run']>) => {
  if (!r.ok) throw new Error(r.error.message);
  return r.created[0] ?? '';
};

describe('zkušební stavby 9-4: smazání řezu nebo výkazu, který je na výkresu, se zeptá', () => {
  const s = new Session();
  const sectionId = created(
    s.run('section.create', { start: { x: 0, y: 0 }, end: { x: 5000, y: 0 }, name: 'Řez X' }),
  );
  const source = { kind: 'section', id: sectionId, name: 'Řez X' };

  it('mimo výkres se neptá', () => {
    expect(mayDelete(s, [source], () => false)).toBe(true);
  });

  it('na výkresu se zeptá, řekne na kterém, a odmítnutí mazání zastaví', () => {
    created(s.run('organizer.placeViews', { sources: [{ kind: 'section', id: sectionId }] }));
    const asked: string[] = [];
    const answer = (yes: boolean) => (t: string) => (asked.push(t), yes);
    expect(mayDelete(s, [source], answer(false))).toBe(false);
    expect(mayDelete(s, [source], answer(true))).toBe(true);
    expect(asked[0]).toContain('01');
    expect(asked[0]).toContain('„Řez X“');
  });
});
