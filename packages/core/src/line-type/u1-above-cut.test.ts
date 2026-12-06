// Rozhodnutí uživatele 2026-12-06 (U1, docs/navrh-schodiste-ai-2-rozhodnuti.md): čára nad rovinou řezu je
// ve všech výkresech čerchovaná u všech prvků; skryté hrany pod řezem zůstávají čárkované.
import { describe, expect, it } from 'vitest';
import { sequentialIds } from '../ids/index.ts';
import type { Primitive } from '../drawing/primitives.ts';
import type { Model } from '../model/types.ts';
import { buildSample, findSample } from '../samples/index.ts';
import { drawView } from '../view/draw-view.ts';

const K = 'rozhodnuti / U1 nad rovinou řezu čerchovaně';
const lt = (p: Primitive) => (p.kind === 'line' ? p.stroke.lineType : undefined);
const planOf = (m: Model) => drawView(m, Object.keys(m.views)[0] as string).primitives;
const withRole = (ps: readonly Primitive[], re: RegExp) =>
  ps.filter((p) => p.kind === 'line' && re.test(p.source.role));

describe('rozhodnutí / U1: čára nad rovinou řezu', () => {
  const m = buildSample(findSample('cara-nad-rezem')!, sequentialIds());
  const ps = planOf(m);

  it(`${K}: stěna, deska, otvor ve stropě, trám a okno nad řezem`, () => {
    for (const [name, re] of [
      ['deska', /^deska nad řezem/],
      ['otvor ve stropě', /^otvor v desce/],
      ['trám', /^trám nad řezem/],
      ['okno nad řezem', /^otvor mimo řez/],
    ] as const) {
      const found = withRole(ps, re).filter((p) => lt(p) !== 'solid');
      expect(found.length, name).toBeGreaterThan(0);
      expect(
        found.every((p) => lt(p) === 'dash-dot'),
        name,
      ).toBe(true);
    }
  });

  it(`${K}: nad řezem nezůstala žádná čárkovaná čára konstrukce`, () => {
    const above = ps.filter((p) => p.kind === 'line' && /nad řezem/.test(p.source.role));
    expect(above.length).toBeGreaterThan(0);
    expect(above.every((p) => lt(p) === 'dash-dot')).toBe(true);
  });

  it(`${K}: schodiště a zábradlí nad řezem`, () => {
    const s = buildSample(findSample('schodiste-u')!, sequentialIds());
    const st = Object.values(s.storeys).find((x) => x.name === '1.NP')!;
    const v = Object.values(s.views).find((x) => x.storeyId === st.id)!;
    const types = new Set(drawView(s, v.id).primitives.flatMap((p) => (p.kind === 'line' ? [lt(p)] : [])));
    expect(types.has('dash-dot')).toBe(true);
    expect(types.has('dashed')).toBe(false);
  });

  it('rozhodnuti / U1: skrytá hrana pod řezem zůstala čárkovaná', () => {
    const f = withRole(ps, /^otvor mimo řez/);
    expect(f.length).toBeGreaterThan(0);
    // okno s parapetem 900 leží v řezu (neprochází sem); otvor pod řezem má čárkovaně: rovina řezu nad ním.
    const m2 = buildSample(findSample('cara-nad-rezem')!, sequentialIds());
    const v = Object.values(m2.views)[0]!;
    (m2.views[v.id] as { cutPlane: number }).cutPlane = 2500;
    const below = withRole(drawView(m2, v.id).primitives, /^otvor mimo řez/);
    expect(below.some((p) => lt(p) === 'dashed')).toBe(true);
  });
});
