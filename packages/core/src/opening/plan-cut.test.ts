import { describe, expect, it } from 'vitest';
import { vec } from '../geometry/index.ts';
import { fixture } from '../testing/fixture.ts';
import { drawView } from '../view/draw-view.ts';
import { wallGeometry } from '../wall/geometry.ts';
import { getWall } from '../wall/queries.ts';
import { openingPlanCut } from './plan-cut.ts';

const roles = (f: ReturnType<typeof fixture>, id: string) =>
  drawView(f.model, f.viewId)
    .primitives.filter((p) => p.source.elementId === id)
    .map((p) => p.source.role);

/** Okno 1k (výška 1 200) nebo kulaté (800) ve stěně 3 000. */
function setup(sill: number, template = 'okno-1k') {
  const f = fixture();
  const w = f.line(vec(0, 0), vec(6000, 0), { typeId: f.type('Nosná zeď 330') });
  const [o] = f.run('window.place', { wallId: w, template, offset: 2000, openSide: 'ref', sill });
  return { f, w: w as string, o: o as string };
}

/** Počet smyček obrysu stěny (přerušená stěna = 2). */
const outlines = (f: ReturnType<typeof fixture>, w: string) =>
  wallGeometry(f.model, getWall(f.model, w), f.model.views[f.viewId]!.cutPlane).outlines.length;

describe('STAV-rovina-rezu 1 (Revit: okno v řezané stěně je řezané; ČSN: rovina řezu prochází okny)', () => {
  it('okno s parapetem 1 500 nad rovinou 1 000: stěna přerušená, okno řezem, žádný čárkovaný obrys', () => {
    const { f, w, o } = setup(1500);
    expect(outlines(f, w)).toBe(2);
    const r = roles(f, o);
    expect(r).not.toContain('otvor mimo řez');
    expect(r).toContain('rám');
    const cut = openingPlanCut(f.model, f.model.openings[o]!, 1000);
    expect(cut).toMatchObject({ relation: 'cut', lifted: true, height: 2100 });
  });

  it('nika a prázdný otvor nad rovinou řezu: stejné pravidlo (stěna přerušená)', () => {
    const f = fixture();
    const w = f.line(vec(0, 0), vec(6000, 0), { typeId: f.type('Nosná zeď 330') });
    const [n] = f.run('opening.create', {
      wallId: w,
      offset: 500,
      width: 800,
      sill: 1200,
      height: 600,
      kind: 'niche',
    });
    const [h] = f.run('opening.create', { wallId: w, offset: 3000, width: 800, sill: 1400, height: 400 });
    expect(roles(f, n as string)).not.toContain('otvor mimo řez');
    expect(roles(f, h as string)).not.toContain('otvor mimo řez');
    expect(outlines(f, w as string)).toBe(2);
  });
});

describe('STAV-rovina-rezu 2 (ČSN 01 3420: okna nad rovinou řezu čárkovaně)', () => {
  it('nadsvětlík s parapetem 2 200 zůstává čárkovaný, stěna nepřerušená', () => {
    const { f, w, o } = setup(2200, 'okno-kulate');
    expect(roles(f, o)).toEqual(['otvor mimo řez']);
    expect(outlines(f, w)).toBe(1);
    expect(openingPlanCut(f.model, f.model.openings[o]!, 1000)).toMatchObject({ relation: 'above' });
  });

  it('otvor pod rovinou řezu se nemění (čárkovaně)', () => {
    const f = fixture();
    const w = f.line(vec(0, 0), vec(6000, 0));
    const [o] = f.run('opening.create', { wallId: w, offset: 500, width: 600, sill: 100, height: 400 });
    expect(roles(f, o as string)).toEqual(['otvor mimo řez']);
  });
});

describe('STAV-rovina-rezu 3 (Archicad: zobrazení v půdorysu u prvku)', () => {
  it('volba „nad rovinou“ dá čárkovaně, „řezem“ řeže i vysoké okno', () => {
    const { f, w, o } = setup(2200, 'okno-kulate');
    f.run('opening.setPlanDisplay', { openingIds: [o], display: 'cut' });
    expect(outlines(f, w)).toBe(2);
    expect(openingPlanCut(f.model, f.model.openings[o]!, 1000)).toMatchObject({ lifted: true, height: 2600 });
    f.run('opening.update', { openingIds: [o], sill: 1500 });
    f.run('opening.setPlanDisplay', { openingIds: [o], display: 'overhead' });
    expect(roles(f, o)).toEqual(['otvor mimo řez']);
    expect(outlines(f, w)).toBe(1);
    f.run('opening.setPlanDisplay', { openingIds: [o], display: 'auto' });
    expect(f.model.openings[o]!.planDisplay).toBeUndefined();
  });
});
