import { describe, expect, it, vi } from 'vitest';
import { fixture } from '../testing/fixture.ts';
import { CommandFailure } from './types.ts';

const state = vi.hoisted(() => ({ fail: false }));

vi.mock('./follow.ts', async (original) => {
  const real = await original<typeof import('./follow.ts')>();
  return {
    followAll: (...args: Parameters<typeof real.followAll>) => {
      if (state.fail) throw new CommandFailure('invalid', 'navázaný přepočet nejde');
      return real.followAll(...args);
    },
  };
});

describe('fronta 01-5: odmítnutí z navázaného přepočtu', () => {
  it('fronta 01-5: vrátí se jako { ok: false }, ne jako výjimka, a model se nezmění', () => {
    const f = fixture();
    const id = f.line({ x: 0, y: 0 }, { x: 5000, y: 0 });
    const before = f.model;
    state.fail = true;
    const r = f.editor.execute('wall.offset', { wallId: id, distance: 400 });
    state.fail = false;
    expect(r).toEqual({ ok: false, error: { code: 'invalid', message: 'navázaný přepočet nejde' } });
    expect(f.model).toBe(before);
  });
});
