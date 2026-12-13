import { describe, expect, it } from 'vitest';
import type { Primitive } from '../../drawing/primitives.ts';
import { vec } from '../../geometry/index.ts';
import { drawSection } from '../../section/draw.ts';
import { fixture } from '../../testing/fixture.ts';
import { drawView } from '../../view/draw-view.ts';

const roles = (prims: readonly Primitive[], role: string) =>
  prims.filter((p) => p.kind === 'line' && p.source.role === role).length;

describe('pokyn uživatele 2026-12-13 (STAV-hladiny): stěny v sadách Nábytek a Elektro hrubě, bez vrstev', () => {
  const setup = () => {
    const f = fixture();
    f.line(vec(0, 0), vec(4000, 0), { typeId: f.type('Obvodová zateplená 465') });
    const [sec] = f.run('section.create', { start: { x: 2000, y: -2000 }, end: { x: 2000, y: 2000 } });
    return { f, sec: sec as string };
  };

  it('půdorys: Projekt kreslí hranice vrstev, Nábytek a Elektro jen obrys', () => {
    const { f } = setup();
    const plan = (style: string) => {
      f.run('view.setStyle', { viewId: f.viewId, styleId: f.style(style) });
      return drawView(f.model, f.viewId).primitives;
    };
    expect(roles(plan('Projekt'), 'hranice vrstvy')).toBeGreaterThan(0);
    for (const style of ['Nábytek', 'Elektro']) {
      expect(roles(plan(style), 'hranice vrstvy'), style).toBe(0);
      expect(roles(plan(style), 'obrys'), style).toBeGreaterThan(0);
    }
  });

  it('řez: stěna v řezu sady Nábytek bez hranic vrstev a šraf', () => {
    const { f, sec } = setup();
    const draw = (style: string) => {
      f.run('section.update', { sectionId: sec, styleId: f.style(style) });
      return drawSection(f.model, sec).primitives;
    };
    expect(roles(draw('Projekt'), 'hranice vrstvy')).toBeGreaterThan(0);
    const furn = draw('Nábytek');
    expect(roles(furn, 'hranice vrstvy')).toBe(0);
    expect(furn.filter((p) => p.kind === 'hatch')).toHaveLength(0);
  });

  it('style.setOptions categoryDetail: stěny zpět podle předlohy (null) vrátí hranice vrstev', () => {
    const { f } = setup();
    f.run('view.setStyle', { viewId: f.viewId, styleId: f.style('Nábytek') });
    f.run('style.setOptions', { styleId: f.style('Nábytek'), categoryDetail: null });
    expect(f.model.display.styles[f.style('Nábytek')]?.categoryDetail).toBeUndefined();
    expect(roles(drawView(f.model, f.viewId).primitives, 'hranice vrstvy')).toBeGreaterThan(0);
  });
});
