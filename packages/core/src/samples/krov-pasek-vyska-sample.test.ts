import { describe, expect, it } from 'vitest';
import { braceResult, inferBracePlace } from '../beam/brace.ts';
import type { Beam } from '../beam/types.ts';
import { sequentialIds } from '../ids/index.ts';
import { buildSample, findSample } from './index.ts';

const P = 'pokyn uživatele 2026-11-30 / pásek';

describe(`${P}: scéna krov-pasek-vyska`, () => {
  it(`${P} / krov-pasek-vyska: pásky z generátoru 1700 / 45°, jeden ručně 1400 / 55°, řez po vaznici`, () => {
    const s = findSample('krov-pasek-vyska');
    if (!s) throw new Error('Chybí ukázka krov-pasek-vyska');
    const m = buildSample(s, sequentialIds());
    const braces = Object.values(m.elements).filter(
      (e): e is Beam => e.category === 'beam' && e.role === 'brace',
    );
    const places = braces.map((b) => inferBracePlace(m, b));
    expect(braces.length).toBeGreaterThanOrEqual(8);
    expect(places.filter((p) => p?.footHeight === 1700 && p.angle === 45)).toHaveLength(braces.length - 1);
    expect(places.filter((p) => p?.footHeight === 1400 && p.angle === 55)).toHaveLength(1);
    expect(braces.every((b) => 'arm' in (braceResult(m, b) ?? {}))).toBe(true);
    expect(Object.values(m.sections).some((x) => x.name === 'Řez B – po vaznici')).toBe(true);
  });
});
