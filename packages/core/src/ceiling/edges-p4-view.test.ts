// Podhled za rovinou řezu a v pohledu (hlášení koordinátora 2026-12-27): kreslí se jen skutečná tělesa, nad přesahem desky
// kaslíku je volná mezera.
import { describe, expect, it } from 'vitest';
import { intersectPolys, polygonsArea, rect } from '../covering/polygon.ts';
import { vec, type Vec2 } from '../geometry/index.ts';
import { sequentialIds, type Id } from '../ids/index.ts';
import { buildSample } from '../samples/build.ts';
import { CEILING_ISLAND } from '../samples/scenes-podhledy-hrany.ts';
import { CEILING_LEVELS } from '../samples/scenes-podhledy.ts';
import { drawSection } from '../section/draw.ts';
import { atFrame, sectionFrame, toFrame } from '../section/frame.ts';
import type { Section } from '../section/types.ts';
import { ceilingBoards, ceilingFaces } from './edge-bodies.ts';
import { suspendedProjection } from './section.ts';
import { solvedCeilings, type CeilingSolved } from './solve.ts';
import { island, living } from './testing.ts';

const P = 'navrh-podhledy P4';
type Flat = ReturnType<typeof living> | ReturnType<typeof island>;

/** Řez napříč pokojem v místě x, pohled na východ (nebo na západ). */
function cutAt(t: Flat, x: number, west = false) {
  const ends = [vec(x, 5800), vec(x, -800)];
  const [start, end] = west ? ends.reverse() : ends;
  const [sid = ''] = t.f.run('section.create', { start, end, scale: 20 }) as Id[];
  t.f.run('section.update', { sectionId: sid, styleId: t.f.style('Projekt') });
  const f = sectionFrame(t.f.model.sections[sid] as Section);
  const seen = suspendedProjection(t.f.model, t.s(), f, null);
  return { sid, f, seen, shapes: seen.flatMap((p) => p.shapes) };
}

/** Svislé čáry podhledu v kresbě řezu: u, od, do. */
const uprights = (t: Flat, sid: Id) =>
  drawSection(t.f.model, sid).primitives.flatMap((p) => {
    if (
      p.kind !== 'line' ||
      p.source?.elementId !== t.ceilingId ||
      /závěs|rošt|výška|LED/.test(p.source.role ?? '')
    )
      return [];
    const n = p.points.length;
    return p.points.slice(0, p.closed ? n : n - 1).flatMap((a, i) => {
      const b = p.points[(i + 1) % n] as typeof a;
      return Math.abs(a.x - b.x) < 0.5 && Math.abs(a.y - b.y) > 1
        ? [[a.x, Math.min(a.y, b.y), Math.max(a.y, b.y)]]
        : [];
    });
  }) as [number, number, number][];

describe(`${P}: co je za řezem`, () => {
  it.each([
    ['pod podhledem', false],
    ['pod holým stropem', true],
  ])(`${P}: ostrůvek %s má nad přesahem desky volnou mezeru`, (_, bare) => {
    const t = island(bare);
    for (const x of [3600, 3400, 2500]) {
      const { sid } = cutAt(t, x);
      const lines = uprights(t, sid);
      const us = lines.map((l) => l[0]);
      const [u0, u1] = [Math.min(...us), Math.max(...us)];
      expect(u1 - u0).toBeCloseTo(1200, 0);
      // Kraj desky je vysoký jen jako lem (30 mm), krček stojí o 150 mm dál.
      for (const [u, , top] of lines)
        if (Math.min(u - u0, u1 - u) < 149) expect(top).toBeLessThanOrEqual(2430.5);
      expect(lines.some(([u, , top]) => Math.abs(u - u0 - 150) < 1 && top > 2600)).toBe(true);
    }
  });

  it(`${P}: za řezem ani v pohledu není plocha, kde žádné těleso nestojí`, () => {
    for (const t of [island(), island(true), living()])
      for (const [x, west] of [
        [600, false],
        [1900, false],
        [1900, true],
        [3600, false],
        [6900, true],
      ] as const) {
        const { shapes, f } = cutAt(t, x, west);
        const us = (pts: readonly Vec2[]) => pts.map((p) => toFrame(f, p).u);
        const solid = [
          ...ceilingBoards(t.f.model, t.s()).map((r) => ({ polygons: r.polygons, z0: r.bottom, z1: r.top })),
          ...ceilingFaces(t.f.model, t.s()),
        ].flatMap((b) =>
          b.polygons.map((p) => ({
            outer: rect(Math.min(...us(p.outer)) - 1, b.z0 - 1, Math.max(...us(p.outer)) + 1, b.z1 + 1),
            holes: [],
          })),
        );
        for (const shape of shapes)
          expect(polygonsArea(intersectPolys([shape], solid))).toBeGreaterThan(polygonsArea([shape]) * 0.98);
      }
  });

  it(`${P}: deska a její čelo v jednom líci nemají za řezem spáru`, () => {
    const m = buildSample(CEILING_LEVELS, sequentialIds());
    const [solved] = solvedCeilings(m) as [CeilingSolved];
    const [section] = Object.values(m.sections).filter((s) => s.kind === 'section') as [Section];
    for (const direction of ['left', 'right'] as const) {
      const f = sectionFrame({ ...section, direction });
      const shapes = suspendedProjection(m, solved, f, null).flatMap((p) => p.shapes);
      // Mezi pásem a linkou (y 700–3 500) je vidět zdola na vyšší desku, jinde řez vede dutinou.
      const open = (p: Vec2) => Math.abs(atFrame(f, p.x, 0).y - 2100) < 1400;
      // Vodorovné čáry za řezem; ve výšce spáry (rub spodní desky) žádná.
      const levels = shapes.flatMap((p) =>
        p.outer.flatMap((q, i) => {
          const n = p.outer[(i + 1) % p.outer.length] as Vec2;
          return Math.abs(n.y - q.y) < 0.1 && Math.abs(n.x - q.x) > 20 && open({ x: (n.x + q.x) / 2, y: 0 })
            ? [Math.round(q.y * 10) / 10]
            : [];
        }),
      );
      expect(levels).toContain(2500);
      expect(levels).not.toContain(2512.5);
    }
  });

  it(`${P}: zaoblený krček je za řezem jedna plocha bez škvír mezi dílky oblouku`, () => {
    const m = buildSample(CEILING_ISLAND, sequentialIds());
    for (const section of Object.values(m.sections).filter((x) => x.kind === 'section'))
      for (const direction of ['left', 'right'] as const)
        for (const s of solvedCeilings(m))
          for (const { shapes } of suspendedProjection(m, s, sectionFrame({ ...section, direction }), null))
            for (const p of shapes) {
              const us = [...new Set(p.outer.map((q) => Math.round(q.x * 100) / 100))].sort((a, b) => a - b);
              us.slice(1).forEach((u, i) => expect(u - (us[i] as number)).toBeGreaterThan(1));
            }
  });
});
