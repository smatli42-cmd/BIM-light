import { describe, expect, it } from 'vitest';
import { vec, type Vec2 } from '../geometry/index.ts';
import { fixture } from '../testing/fixture.ts';
import { wallSection } from '../wall/queries.ts';
import { fillPlace } from './place.ts';
import { sillOutlines, type SillOutline } from './sill.ts';
import { fillSolids } from './solids.ts';

/** Oblouková stěna 300 mm (střed 0,0, poloměr osy 3000) a okno se dvěma parapety. */
function arcSetup() {
  const f = fixture();
  const [w] = f.run('wall.create', {
    storeyId: f.storeyId,
    typeId: f.type('Zdivo 300'),
    path: { kind: 'arc', start: vec(3000, 0), end: vec(-3000, 0), bulge: 1 },
  });
  const [o] = f.run('window.place', { wallId: w, template: 'okno-2k', offset: 3000 });
  const op = () => f.model.openings[o as string]!;
  const faces = wallSection(f.model, f.wall(w as string)).faces;
  const p = () => fillPlace(f.model, op())!;
  // Poloměr líce v hloubce v od vnějšího líce (oblouk proti směru hodin, normála do středu).
  const radiusAt = (v: number) => 3000 - (p().vExt + p().inward * v);
  return { f, o: o as string, op, p, faces, radiusAt };
}

const r = (q: Vec2) => Math.hypot(q.x, q.y);
const side = (s: SillOutline[], k: 'inner' | 'outer') => s.find((x) => x.side === k)!;

describe('připomínka uživatele 2026-11-30 (okna 7): tvar parapetu v obloukové stěně', () => {
  it('podle stěny (výchozí): přední hrana soustředná s líci – stejný přesah po celé délce, boky radiálně', () => {
    const { p, radiusAt } = arcSetup();
    const t = p().type;
    for (const k of ['inner', 'outer'] as const) {
      const s = side(sillOutlines(p()), k);
      const front = k === 'inner' ? p().thickness + t.sills.inner.overhang : -t.sills.outer.overhang;
      expect(s.front.length).toBeGreaterThan(4);
      for (const q of s.front) expect(r(q)).toBeCloseTo(radiusAt(front), 6);
      // Boky míří do středu oblouku.
      for (const i of [0, s.back.length - 1]) {
        const [a, b] = [s.back[i]!, s.front[i]!];
        expect(Math.abs(a.x * b.y - a.y * b.x) / (r(a) * r(b))).toBeLessThan(1e-9);
      }
    }
  });

  it('rovný: přední hrana přímá, líc nikde nepřečnívá a přesah od nejvzdálenějšího bodu líce sedí', () => {
    const { f, o, p, radiusAt } = arcSetup();
    f.run('opening.setSillShape', { openingIds: [o], inner: 'straight', outer: 'straight' });
    const t = p().type;
    for (const k of ['inner', 'outer'] as const) {
      const s = side(sillOutlines(p()), k);
      expect(s.front).toHaveLength(2);
      const [a, b] = s.front as [Vec2, Vec2];
      // Vzdálenost bodů líce od přímky přední hrany: nejmenší = přesah (líc je celý za hranou).
      const len = Math.hypot(b.x - a.x, b.y - a.y);
      const dist = (q: Vec2) => Math.abs((b.x - a.x) * (a.y - q.y) - (a.x - q.x) * (b.y - a.y)) / len;
      const face = radiusAt(k === 'inner' ? p().thickness : 0);
      const [ba, bb] = s.back as [Vec2, Vec2];
      const pts = Array.from({ length: 41 }, (_, i) => {
        const ang = Math.atan2(ba.y, ba.x) + ((Math.atan2(bb.y, bb.x) - Math.atan2(ba.y, ba.x)) * i) / 40;
        return { x: face * Math.cos(ang), y: face * Math.sin(ang) };
      });
      const over = k === 'inner' ? t.sills.inner.overhang : t.sills.outer.overhang;
      expect(Math.min(...pts.map(dist))).toBeCloseTo(over, 0);
    }
  });

  it('3D: parapet podle stěny je uzavřené těleso na spodním ostění', () => {
    const { f, op, p } = arcSetup();
    const sills = fillSolids(f.model, op()).filter((x) => x.role === 'sill');
    expect(sills).toHaveLength(2);
    for (const s of sills)
      expect(Math.min(...s.mesh.filter((_, i) => i % 3 === 2))).toBeCloseTo(p().bottom, 6);
  });

  it('přímá stěna: tvar parapetu nic nemění (obdélník)', () => {
    const f = fixture();
    const w = f.line(vec(0, 0), vec(5000, 0));
    const [o] = f.run('window.place', { wallId: w, template: 'okno-1k', offset: 2000, openSide: 'ref' });
    const op = () => f.model.openings[o as string]!;
    const before = sillOutlines(fillPlace(f.model, op())!);
    f.run('opening.setSillShape', { openingIds: [o], inner: 'straight', outer: 'straight' });
    expect(sillOutlines(fillPlace(f.model, op())!)).toEqual(before);
    expect(before.every((s) => s.front.length === 2)).toBe(true);
  });
});
