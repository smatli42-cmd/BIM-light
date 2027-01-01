// Kontrola před odesláním (pokyn uživatele 2027-01-01: méně čekání na kontroly).
import { expect, it } from 'vitest';
import { pushed } from './pred-odeslanim.mjs';

const A = 'a'.repeat(40);
const B = 'b'.repeat(40);
const NONE = '0'.repeat(40);

it('pokyn 2027-01-01 / před odesláním: hlídají se jen větve s CI', () => {
  const line = (sha, remote) => `refs/heads/x ${sha} ${remote} ${NONE}`;
  expect(pushed(line(A, 'refs/heads/auto/koty'))).toEqual([A]);
  expect(pushed(line(A, 'refs/heads/nahledy/koty'))).toEqual([A]);
  expect(pushed(line(A, 'refs/heads/prace'))).toEqual([A]);
  expect(pushed(line(A, 'refs/heads/claude/zkouska'))).toEqual([]);
  expect(pushed(line(A, 'refs/tags/vydani-6'))).toEqual([]);
  expect(pushed([line(A, 'refs/heads/main'), line(B, 'refs/heads/auto/b')].join('\n'))).toEqual([A, B]);
});

it('pokyn 2027-01-01 / před odesláním: smazání větve a prázdný vstup se nekontrolují', () => {
  expect(pushed(`(delete) ${NONE} refs/heads/auto/koty ${A}`)).toEqual([]);
  expect(pushed('')).toEqual([]);
});
