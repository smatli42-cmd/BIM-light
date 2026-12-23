// Revize 2026-12-24 (RD-16): neúplná čára řezu se odmítne, příkaz nespadne.
import { describe, expect, it } from 'vitest';
import { vec } from '../../geometry/index.ts';
import { fixture } from '../../testing/fixture.ts';

const P = 'revize 2026-12-24 / RD-16';

describe(`${P}: section.create`, () => {
  it.each([
    ['jen konec', { end: vec(7000, 4500) }],
    ['jen začátek', { start: vec(7000, 4500) }],
    ['nic', {}],
  ])(`${P}: zadaný %s = řádné odmítnutí`, (_n, params) => {
    const r = fixture().editor.execute('section.create', params);
    expect(r).toMatchObject({ ok: false, error: { code: 'invalid-params' } });
  });
});
