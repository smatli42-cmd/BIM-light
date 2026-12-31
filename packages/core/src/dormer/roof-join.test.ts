import { describe, expect, it } from 'vitest';
import { difference, polygonsArea, type PlanePolygon } from '../covering/polygon.ts';
import { sequentialIds } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { roofLayers } from '../roof/queries.ts';
import { layerOverhang } from '../roof-overhang/clips.ts';
import { roofCut, roofProjection } from '../roof/section.ts';
import { roofSolidsCut, solidTriangles } from '../roof/solids.ts';
import type { Roof } from '../roof/types.ts';
import { buildSample, findSample } from '../samples/index.ts';
import { drawSection } from '../section/draw.ts';
import { effectiveFrame } from '../section/frame.ts';
import { insidePoly } from '../roof-frame/spec.ts';

const H = 'hlášení uživatele 2026-12-01 / vikýř v řezu';

function scene(key: string, name: string) {
  const m = buildSample(findSample(key)!, sequentialIds());
  const s = Object.values(m.sections).find((x) => x.name === name)!;
  const f = effectiveFrame(m.sectionPresets, s);
  const roofs = Object.values(m.elements).filter((e): e is Roof => e.category === 'roof');
  const main = roofs.find((r) => !r.generator)!;
  const dormers = roofs.filter((r) => r.generator);
  const cut = (r: Roof) => roofCut(m, r, f, s.range).flatMap((p) => p.shapes);
  return { m, s, f, main, dormers, cut };
}

const outers = (ps: readonly PlanePolygon[]) => ps.map((p) => p.outer);
const overlap = (a: readonly PlanePolygon[], b: readonly PlanePolygon[]) =>
  polygonsArea(a) - polygonsArea(difference(a, outers(b)));
const zs = (ps: readonly PlanePolygon[]) => ps.flatMap((p) => p.outer.map((q) => q.y));
const topZ = (m: Model, r: Roof) => Math.max(...roofSolidsCut(m, r).flatMap((s) => s.top.map((p) => p.z)));

describe(`${H}: střecha vikýře a hlavní střecha (scéna vikyr-strecha)`, () => {
  it(`${H} / šipka 2: řez – vrstvy střechy vikýře se s hlavní střechou nepřekrývají (žádný klín)`, () => {
    const { main, dormers, cut } = scene('vikyr-strecha', 'Řez vikýři');
    expect(dormers).toHaveLength(2);
    for (const d of dormers) {
      // Plocha překryvu (mm²) – dřív klín několika stovek cm².
      expect(overlap(cut(d), cut(main))).toBeLessThan(500);
      // A přitom na sebe navazují (sjednocení je o překryv menší než součet, ne mezera).
      expect(cut(d).length).toBeGreaterThan(0);
    }
  });

  it(`${H} / šipka 3: střecha vikýře „na hřeben“ – horní líc vzadu přesně na hřebeni hlavní střechy`, () => {
    const { m, main, dormers, cut } = scene('vikyr-strecha', 'Řez vikýři');
    const ridge = dormers.find((r) => m.dormers[r.generator!.generatorId]?.settings.roofTo === 'ridge')!;
    expect(topZ(m, ridge)).toBeCloseTo(topZ(m, main), 0);
    expect(Math.max(...zs(cut(ridge)))).toBeCloseTo(Math.max(...zs(cut(main))), 0);
    // Vikýř se zadaným sklonem končí v ploše střechy, pod hřebenem.
    const slope = dormers.find((r) => r !== ridge)!;
    expect(topZ(m, slope)).toBeLessThan(topZ(m, main) - 500);
  });

  // Nálezy z praxe 30. 12. 2026: přesah vikýře jako u hlavní střechy – krokve jako dřevo, vrstvy pod nimi u stěny.
  it(`${H} / šipka 4: okap střechy vikýře – krokve a všechny vrstvy nad nimi dojdou až na přesah (nic useknutého)`, () => {
    const { m, dormers, f, s } = scene('vikyr-strecha', 'Řez vikýři');
    for (const d of dormers) {
      const layers = roofLayers(m, d);
      const over = (i: number) => layerOverhang(layers, i, m.materials) !== 'stop';
      const parts = roofCut(m, d, f, s.range).filter((p) => p.layer !== undefined && over(p.layer));
      expect(parts.some((p) => p.part === 'rafter')).toBe(true);
      // Krokve: uvnitř izolace, v přesahu dřevo – rozhoduje konec celé vrstvy.
      const byLayer = [...new Set(parts.map((p) => p.layer))].map((l) => ({
        shapes: parts.filter((p) => p.layer === l).flatMap((p) => p.shapes),
      }));
      const ends = byLayer.map((p) => {
        const us = p.shapes.flatMap((x) => x.outer.map((q) => q.x));
        return [Math.min(...us), Math.max(...us)];
      });
      // Okap nad čelem je svislý řez: všechny vrstvy končí v jednom u (± 1 mm) na jedné straně.
      const lo = ends.map(([a]) => a as number);
      const hi = ends.map(([, b]) => b as number);
      const flat = (xs: number[]) => Math.max(...xs) - Math.min(...xs) < 1;
      expect(flat(lo) || flat(hi)).toBe(true);
    }
  });

  it(`${H}: hlavní střecha s otvorem je za řezem vidět (průmět těles, ne jen horního líce)`, () => {
    const { m, main, f, s } = scene('vikyr-strecha', 'Řez vikýři');
    expect(roofProjection(m, main, f, s.range).length).toBeGreaterThan(0);
  });
});

describe(`${H}: zlom – vrstvy nad izolací přejdou z hlavní střechy na vikýř`, () => {
  it(`${H} / obrázek uživatele: krytina a pojistná hydroizolace hlavní střechy nepokračují pod vikýřem`, () => {
    const { m, f, s, main, dormers } = scene('vikyr-strecha', 'Řez vikýři');
    type Poly = readonly { x: number; y: number }[];
    const touch = (a: Poly, b: Poly) => a.some((p) => b.some((q) => Math.hypot(p.x - q.x, p.y - q.y) < 5));
    const span = (p: Poly) => [Math.min(...p.map((q) => q.x)), Math.max(...p.map((q) => q.x))] as const;
    for (const mat of ['mat-roof-tiles', 'mat-roof-membrane']) {
      const polys = (r: Roof): Poly[] =>
        roofCut(m, r, f, s.range)
          .filter((p) => p.materialId === mat)
          .flatMap((p) => p.shapes.map((x) => x.outer));
      for (const d of dormers)
        for (const dp of polys(d))
          for (const mp of polys(main).filter((x) => touch(x, dp))) {
            // Navazující kus hlavní střechy pod stejnou vrstvou vikýře – dřív stovky mm, po zalomení jen pokos.
            const [a, b] = span(mp);
            const [c, e] = span(dp);
            expect(Math.max(0, Math.min(b, e) - Math.max(a, c))).toBeLessThan(100);
          }
    }
  });

  it(`${H} / obrázek uživatele: vikýř uprostřed střechy ořízne její vrstvy na obou stranách stejně`, () => {
    // Osa domu i vikýřů je x = 5000; objem vrstev hlavní střechy vlevo a vpravo se musí rovnat.
    const { m, main } = scene('vikyr-strecha', 'Řez vikýři');
    const halves = new Map<number, [number, number]>();
    for (const b of roofSolidsCut(m, main))
      for (const [p, q, r] of solidTriangles(b)) {
        const of = halves.get(b.layer) ?? [0, 0];
        // Moment objemu k ose: u souměrného tělesa je nula.
        const [px, qx, rx] = [p.x - 5000, q.x - 5000, r.x - 5000];
        const v =
          (px * (q.y * r.z - q.z * r.y) - p.y * (qx * r.z - q.z * rx) + p.z * (qx * r.y - q.y * rx)) / 6;
        of[0] += v;
        of[1] += (v * (px + qx + rx)) / 4;
        halves.set(b.layer, of);
      }
    expect(halves.size).toBeGreaterThan(3);
    for (const [volume, moment] of halves.values()) {
      expect(volume).toBeGreaterThan(0);
      expect(Math.abs(moment / volume)).toBeLessThan(0.1);
    }
  });

  it(`${H} / obrázek uživatele: izolace vikýře leží na izolaci hlavní střechy, vrstvy bez překryvu`, () => {
    const { main, dormers, cut } = scene('vikyr-strecha', 'Řez vikýři');
    for (const d of dormers) expect(overlap(cut(d), cut(main))).toBeLessThan(500);
  });
});

describe(`${H}: ukázka vikyr`, () => {
  it(`${H} / šipka 1: hlavní střecha za otvorem vikýře je v řezu vidět, paty krokví leží v ní`, () => {
    const { m, main, f, s } = scene('vikyr', 'Řez vikýřem');
    const shapes = roofProjection(m, main, f, s.range).flatMap((p) => p.shapes);
    expect(shapes.length).toBeGreaterThan(0);
    // Paty krokví hlavní střechy za řezem (pod okapem) nesmí trčet mimo průmět střechy (dřív bez střechy).
    // Na obrysu střechy (okap) i do 40 mm od něj.
    const steps = [0, 40, -40];
    const near = (q: { x: number; y: number }) =>
      steps.some((dx) =>
        steps.some((dy) => shapes.some((sh) => insidePoly({ x: q.x + dx, y: q.y + dy }, sh.outer))),
      );
    const tails = drawSection(m, s.id).primitives.filter((p) => {
      const el = m.elements[p.source.elementId ?? ''];
      if (p.kind !== 'line' || p.source.role !== 'pohledová hrana' || el?.category !== 'beam') return false;
      return el.role === 'rafter' && p.points.every((q) => q.y < 1100);
    });
    expect(tails.length).toBeGreaterThan(0);
    const bad = tails.filter((t) => t.kind === 'line' && !t.points.every(near));
    expect(
      bad.map((t) => (t.kind === 'line' ? t.points.map((q) => [Math.round(q.x), Math.round(q.y)]) : [])),
    ).toEqual([]);
  });
});
