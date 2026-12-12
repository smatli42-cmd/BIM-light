// Rozhodnutí uživatele 2026-12-06 (U1, docs/navrh-schodiste-ai-2-rozhodnuti.md): čára nad rovinou řezu je
// ve všech výkresech čerchovaná se dvěma tečkami u všech prvků (opraveno 2026-12-06, zdroj skripta ČVUT FA); skryté hrany pod řezem zůstávají čárkované.
import { describe, expect, it } from 'vitest';
import { sequentialIds } from '../ids/index.ts';
import type { Primitive } from '../drawing/primitives.ts';
import type { Model } from '../model/types.ts';
import { buildSample, findSample } from '../samples/index.ts';
import { defaultLineMeanings } from '../style/items/meanings.ts';
import { drawView } from '../view/draw-view.ts';

const K = 'rozhodnuti / U1 nad rovinou řezu dvojčerchovaně';
const lt = (p: Primitive) => (p.kind === 'line' ? p.stroke.lineType : undefined);
const planOf = (m: Model) => drawView(m, Object.keys(m.views)[0] as string).primitives;
const withRole = (ps: readonly Primitive[], re: RegExp) =>
  ps.filter((p) => p.kind === 'line' && re.test(p.source.role));

describe('rozhodnutí / U1: čára nad rovinou řezu', () => {
  const m = buildSample(findSample('cara-nad-rezem')!, sequentialIds());
  const ps = planOf(m);

  it(`${K}: stěna, deska, otvor ve stropě, trám a okno nad řezem`, () => {
    for (const [name, re] of [
      ['stěna', /^stěna nad řezem/],
      ['deska', /^deska nad řezem/],
      ['otvor ve stropě', /^otvor v desce/],
      ['trám', /^trám nad řezem/],
      ['okno nad řezem', /^otvor mimo řez/],
    ] as const) {
      const found = withRole(ps, re);
      expect(found.length, name).toBeGreaterThan(0);
      expect(
        found.every((p) => lt(p) === 'dash-double-dot-fine'),
        name,
      ).toBe(true);
    }
  });

  it(`${K}: nad řezem nezůstala žádná čárkovaná čára konstrukce`, () => {
    const above = ps.filter((p) => p.kind === 'line' && /nad řezem/.test(p.source.role));
    expect(above.length).toBeGreaterThan(0);
    expect(above.every((p) => lt(p) === 'dash-double-dot-fine')).toBe(true);
  });

  it(`${K}: schodiště a zábradlí nad řezem`, () => {
    const s = buildSample(findSample('schodiste-u')!, sequentialIds());
    const st = Object.values(s.storeys).find((x) => x.name === '1.NP')!;
    const v = Object.values(s.views).find((x) => x.storeyId === st.id)!;
    const types = new Set(drawView(s, v.id).primitives.flatMap((p) => (p.kind === 'line' ? [lt(p)] : [])));
    expect(types.has('dash-double-dot-fine')).toBe(true);
    expect(types.has('dashed')).toBe(false);
  });

  it(`${K}: pero čar nad řezem je u všech prvků stejné a pochází z významu čáry „nad rovinou řezu“`, () => {
    const above = ps.filter(
      (p) => p.kind === 'line' && /nad řezem|^otvor v desce|^otvor mimo/.test(p.source.role),
    );
    const pens = new Set(
      above
        .filter((p) => lt(p) === 'dash-double-dot-fine')
        .map((p) => (p.kind === 'line' ? p.stroke.pen : 0)),
    );
    expect([...pens]).toEqual([defaultLineMeanings().above.pen]);
    const roles = new Set(above.map((p) => (p.kind === 'line' ? p.source.role : '')));
    expect(roles.size).toBeGreaterThan(3);
    expect(defaultLineMeanings().above).toEqual({ pen: 5, lineType: 'dash-double-dot-fine' });
  });

  it(`${K}: ve scéně je vidět rozdíl – osy (referenční čára) mají jednu tečku, nad řezem dvě`, () => {
    const axes = withRole(ps, /^referenční čára/);
    expect(axes.length).toBeGreaterThan(0);
    expect(axes.every((p) => lt(p) === 'dash-dot')).toBe(true);
  });

  it('rozhodnuti / U1: skrytá hrana pod řezem zůstala čárkovaná', () => {
    // Rovina řezu 2 500 mm: okno s parapetem 900 je celé pod ní.
    const m2 = buildSample(findSample('cara-nad-rezem')!, sequentialIds());
    const v = Object.values(m2.views)[0]!;
    (m2.views[v.id] as { cutPlane: number }).cutPlane = 2500;
    const below = withRole(drawView(m2, v.id).primitives, /^otvor mimo řez/);
    expect(below.some((p) => lt(p) === 'dashed')).toBe(true);
  });
});
