// Kresba skříně na nožkách (navrh-nozky 3.3, akceptační list 4): řez nožkou v jemné podrobnosti má nožku,
// klip a kótu rozsahu 90–120, v hrubé jen lištu a mezeru pod dnem; půdorys nožky kroužkem čárkovaně.
import { describe, expect, it } from 'vitest';
import type { Primitive } from '../drawing/primitives.ts';
import { vec } from '../geometry/index.ts';
import { drawSection } from '../section/draw.ts';
import { fixture } from '../testing/fixture.ts';
import { drawView } from '../view/draw-view.ts';
import { cabinetEditorSection, type CabinetEditorView } from './editor-view.ts';
import type { Cabinet } from './types.ts';

const P = 'navrh-nozky 3.3';
type Detail = 'coarse' | 'medium' | 'fine';

function scene() {
  const f = fixture();
  const [id] = f.run('cabinet.create', {
    ...{ storeyId: f.storeyId, point: vec(0, 0), width: 600, height: 820, depth: 560 },
    ...{ plinth: 100, doors: 1, plinthStyle: 'legs' },
  });
  const c = f.model.cabinets[id as string] as Cabinet;
  const section = (view: CabinetEditorView, detail: Detail, at?: number) => {
    const s = cabinetEditorSection(f.model, c, view, at);
    const local = { ...s.local, detail };
    const m = { ...f.model, sections: { ...f.model.sections, [s.id]: { ...s, local } } };
    return drawSection(m, s.id).primitives;
  };
  return { f, section };
}

const texts = (ps: readonly Primitive[]) => ps.flatMap((p) => (p.kind === 'text' ? [p.text] : []));
/** Svislé hrany pod dnem (výška 0–100) – svislice nožek a lišty podle polohy u. */
function edges(ps: readonly Primitive[]): number[] {
  const us = new Set<number>();
  for (const p of ps) {
    if (p.kind !== 'line' || p.source.dimensionId) continue;
    const n = p.points.length;
    for (let i = 0; i < (p.closed ? n : n - 1); i++) {
      const [a, b] = [p.points[i]!, p.points[(i + 1) % n]!];
      if (Math.abs(a.x - b.x) < 0.01 && Math.abs(a.y - b.y) > 50 && Math.max(a.y, b.y) < 101)
        us.add(Math.round(a.x));
    }
  }
  return [...us].sort((a, b) => a - b);
}

describe('kresba nožek', () => {
  it(`${P} / akceptační list 4: řez nožkou – jemná má nožky a kótu „90–120“, střední nožky bez kóty, hrubá jen lištu`, () => {
    const { section } = scene();
    const [fine, medium, coarse] = [
      section('section', 'fine', 50),
      section('section', 'medium', 50),
      section('section', 'coarse', 50),
    ];
    expect(texts(fine)).toContain('90–120');
    expect(texts(medium)).not.toContain('90–120');
    expect(edges(coarse)).toHaveLength(2);
    expect(edges(medium).length).toBeGreaterThanOrEqual(5);
    expect(fine.length).toBeGreaterThan(medium.length);
  });

  it(`${P}: pohled na čelo – nožky za lištou čárkovaně jen v jemné podrobnosti, klip ne`, () => {
    const { section } = scene();
    const hidden = (d: Detail) =>
      section('front', d).filter((p) => /^skrytý dílec (leg|clip):/.test(p.source.role ?? ''));
    expect(hidden('fine').map((p) => p.source.role)).toEqual(
      expect.arrayContaining(['skrytý dílec leg:1', 'skrytý dílec leg:2']),
    );
    expect(hidden('fine').some((p) => p.source.role?.includes('clip'))).toBe(false);
    expect(hidden('medium')).toHaveLength(0);
    expect(hidden('coarse')).toHaveLength(0);
  });

  it(`${P}: půdorys – střední lišta, jemná 4 nožky kroužkem čárkovaně, hrubá bez nožek`, () => {
    const { f } = scene();
    const view = Object.values(f.model.views).find((v) => v.storeyId === f.storeyId)!;
    const roles = (detail: Detail) => {
      const v = { ...view, local: { ...view.local, detail } };
      return drawView({ ...f.model, views: { ...f.model.views, [v.id]: v } }, v.id).primitives.filter((p) =>
        /nožka|soklová lišta/.test(p.source.role ?? ''),
      );
    };
    expect(roles('fine').map((p) => p.source.role)).toEqual(['nožka 1', 'nožka 2', 'nožka 3', 'nožka 4']);
    const [ring] = roles('fine');
    expect(ring?.kind === 'line' && ring.stroke.lineType).toBe('dashed-fine');
    expect(roles('medium').map((p) => p.source.role)).toEqual(['soklová lišta']);
    expect(roles('coarse')).toHaveLength(0);
  });
});
