// Kontroly příkazu wall.connect: stěny se musí stýkat a tentýž konec jde na tutéž stěnu napojit jen jednou.
import { describe, expect, it } from 'vitest';
import { vec } from '../../geometry/index.ts';
import { fixture } from '../../testing/fixture.ts';
import { allConnections } from '../../wall/queries.ts';

function setup() {
  const f = fixture();
  const host = f.line(vec(0, 0), vec(6000, 0));
  const connect = (wallId: string, at: string, toWallId = host) => {
    const r = f.editor.execute('wall.connect', { wallId, end: 'start', toWallId, at });
    return r.ok ? '' : r.error.message;
  };
  return { f, host, connect };
}

describe('fronta 09-5: wall.connect kontroluje napojení', () => {
  it('fronta 09-5: druhé napojení téhož konce na tutéž stěnu odmítne', () => {
    const { f, connect } = setup();
    const b = f.line(vec(6000, 0), vec(6000, 3000));
    expect(connect(b, 'ATEND')).toBe('');
    expect(connect(b, 'ATEND')).toContain('už je');
    expect(connect(b, 'ATPATH')).toContain('už je');
    expect(allConnections(f.model)).toHaveLength(1);
  });

  it('fronta 09-5: stěny, které se v místě nestýkají, nenapojí', () => {
    const { f, connect } = setup();
    const far = f.line(vec(9000, 500), vec(9000, 3000));
    for (const at of ['ATSTART', 'ATEND', 'ATPATH']) expect(connect(far, at)).toContain('nestýkají');
    expect(allConnections(f.model)).toHaveLength(0);
  });

  it('fronta 09-5: T na ose i na líci hostitele a třetí stěna v rohu projdou', () => {
    const { f, connect } = setup();
    const face = f.line(vec(2000, 300), vec(2000, 3000));
    const ref = f.line(vec(4000, 0), vec(4000, -3000));
    expect(connect(face, 'ATPATH')).toBe('');
    expect(connect(ref, 'ATPATH')).toBe('');
    const b = f.line(vec(6000, 0), vec(6000, 3000));
    const c = f.line(vec(6000, 0), vec(9000, 0));
    expect(connect(b, 'ATEND')).toBe('');
    expect(connect(c, 'ATEND')).toBe('');
    expect(connect(c, 'ATSTART', b)).toBe('');
  });
});
