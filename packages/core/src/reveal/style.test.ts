// Styl pohledu × ostění (navrh-nastaveni-zobrazeni, etapa O1): skrýt nebo přepsat omítku a zateplení v ostění.
import { describe, expect, it } from 'vitest';
import type { Primitive } from '../drawing/primitives.ts';
import { vec } from '../geometry/index.ts';
import { drawSection } from '../section/draw.ts';
import { wallSolids } from '../solids-3d/solids.ts';
import { fixture } from '../testing/fixture.ts';
import { drawView } from '../view/draw-view.ts';
import { revealAreas } from './area.ts';

// Změna šířky typu z 900 na 1000 drží střed otvoru.
const [X, W] = [2450, 1000];

function scene(template = 'okno-1k') {
  const f = fixture();
  const w = f.line(vec(0, 0), vec(6000, 0), { typeId: f.type('Obvodová zateplená 465') });
  const [id, t] = f.run('window.place', { wallId: w, template, offset: 2500 });
  f.run('windowType.update', { typeId: t, width: W });
  f.run('opening.flipFill', { openingIds: [id], side: true });
  const viewId = Object.values(f.model.views).find((v) => v.storeyId === f.storeyId)!.id;
  const x = X + W / 2;
  const [sectionId] = f.run('section.create', { name: 'A', points: [vec(x, -2000), vec(x, 2000)] });
  const set = (items: Record<string, unknown>) => {
    for (const view of [viewId, sectionId!]) f.run('display.setItems', { viewId: view, items });
  };
  const lines = (ps: readonly Primitive[]) =>
    ps.filter((p) => p.kind === 'line' && p.source.elementId === w) as Extract<Primitive, { kind: 'line' }>[];
  return {
    f,
    w,
    id: id!,
    /** Levá hrana otvoru (změna šířky typu drží jeho střed). */
    from: f.model.openings[id!]!.offset,
    set,
    plan: () => lines(drawView(f.model, viewId).primitives),
    section: () => lines(drawSection(f.model, sectionId!).primitives),
  };
}

type Lines = ReturnType<ReturnType<typeof scene>['plan']>;
const length = (ls: Lines) =>
  ls.reduce((s, l) => {
    const pts = l.closed ? [...l.points, l.points[0]!] : l.points;
    return s + pts.slice(1).reduce((a, q, i) => a + Math.hypot(q.x - pts[i]!.x, q.y - pts[i]!.y), 0);
  }, 0);
const inHole = (ls: Lines) =>
  ls.flatMap((l) => l.points).filter((q) => q.x > X + 1 && q.x < X + W - 1).length;

describe('navrh-nastaveni-zobrazeni / ostění: položky stylu', () => {
  it('navrh-nastaveni-zobrazeni / ostění: skrytá omítka a zateplení z půdorysu a řezu zmizí, 3D a výkaz ne', () => {
    const s = scene();
    const o = () => s.f.model.openings[s.id]!;
    const mesh = () => JSON.stringify(wallSolids(s.f.model, s.f.wall(s.w)));
    const [solid, areas] = [mesh(), JSON.stringify(revealAreas(s.f.model, o()))];
    const [plan, section] = [s.plan(), s.section()];
    expect(inHole(plan)).toBeGreaterThan(0);
    s.set({ 'window.revealFinish': { visible: false }, 'window.revealInsulation': { visible: false } });
    expect(inHole(s.plan())).toBe(0);
    expect(length(s.section())).toBeLessThan(length(section));
    expect(mesh()).toBe(solid);
    expect(JSON.stringify(revealAreas(s.f.model, o()))).toBe(areas);
    // Položka dveří okno nemění.
    s.set({ 'window.revealFinish': { visible: true }, 'window.revealInsulation': { visible: true } });
    s.set({ 'door.revealFinish': { visible: false } });
    expect(s.plan()).toEqual(plan);
  });

  it('navrh-nastaveni-zobrazeni / ostění: skrýt jen zateplení nechá omítku na hraně otvoru', () => {
    const s = scene();
    s.set({ 'window.revealInsulation': { visible: false } });
    expect(inHole(s.plan())).toBeGreaterThan(0);
    s.set({ 'window.revealFinish': { visible: false } });
    expect(inHole(s.plan())).toBe(0);
  });

  it.each(['okno-1k', 'okno-oblouk'])(
    'navrh-nastaveni-zobrazeni / ostění: barva a pero jen na materiálu v ostění, čáry se neztratí (%s)',
    (template) => {
      const s = scene(template);
      const before = { plan: length(s.plan()), section: length(s.section()) };
      s.set({ 'window.revealInsulation': { color: '#cc0000', pen: 2 } });
      for (const view of ['plan', 'section'] as const) {
        const now = s[view]();
        const red = now.filter((l) => l.stroke.color === '#cc0000');
        expect(red.length, view).toBeGreaterThan(0);
        expect(red.every((l) => l.stroke.pen === 2)).toBe(true);
        expect(length(now)).toBeCloseTo(before[view], 0);
        if (view === 'plan')
          for (const q of red.flatMap((l) => l.points)) {
            expect(q.x).toBeGreaterThan(s.from - 1);
            expect(q.x).toBeLessThan(s.from + W + 1);
          }
      }
    },
  );
});
