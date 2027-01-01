import { describe, expect, it } from 'vitest';
import { difference, polygonsArea, planePolygon, type PlanePolygon } from '../covering/polygon.ts';
import type { Primitive } from '../drawing/primitives.ts';
import type { Vec2 } from '../geometry/index.ts';
import { sequentialIds } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { buildSample, findSample } from '../samples/index.ts';
import type { Beam } from '../beam/types.ts';
import { beamCut } from '../beam/section.ts';
import { drawSection } from './draw.ts';
import { effectiveFrame } from './frame.ts';
import { sectionContent } from './content.ts';

const P = 'pokyn uživatele 2026-11-30 / řez';

function scene(detail?: 'coarse' | 'medium' | 'fine', key = 'tram-v-rezu') {
  let m = buildSample(findSample(key)!, sequentialIds());
  const s = Object.values(m.sections).find((x) => x.kind === 'section')!;
  if (detail) m = { ...m, sections: { ...m.sections, [s.id]: { ...s, local: { ...s.local, detail } } } };
  return { m, s, prims: drawSection(m, s.id).primitives };
}

/** Průřez trámu rovinou řezu z geometrie (nezávisle na kresbě). */
function section(m: Model, s: ReturnType<typeof scene>['s'], b: Beam): Vec2[][] {
  return beamCut(m, b, effectiveFrame(m.sectionPresets, s), s.range).flatMap((p) =>
    p.shapes.map((x) => [...x.outer]),
  );
}

/** Leží bod na některé čáře obrysu? */
function onOutline(prims: readonly Primitive[], q: Vec2): boolean {
  return prims.some((p) => {
    if (p.kind !== 'line' || p.source.role !== 'obrys') return false;
    const pts = p.closed ? [...p.points, p.points[0] as Vec2] : p.points;
    return pts.some((a, i) => {
      const b = pts[i + 1];
      if (!b) return false;
      const l = Math.hypot(b.x - a.x, b.y - a.y);
      const cr = Math.abs((b.x - a.x) * (q.y - a.y) - (b.y - a.y) * (q.x - a.x)) / (l || 1);
      const t = ((q.x - a.x) * (b.x - a.x) + (q.y - a.y) * (b.y - a.y)) / (l * l || 1);
      return cr < 0.5 && t > -1e-6 && t < 1 + 1e-6;
    });
  });
}

const beamBy = (m: Model, role: string) =>
  Object.values(m.elements).filter((e): e is Beam => e.category === 'beam' && e.role === role);

/** Plocha (mm²) průniku polygonů dvou skupin; každý zvlášť – výplň a šrafa leží na stejné ploše. */
function overlap(a: readonly (readonly Vec2[])[], b: readonly (readonly Vec2[])[]): number {
  return a.reduce((sum, r) => {
    const A: PlanePolygon[] = planePolygon(r);
    return sum + polygonsArea(A) - polygonsArea(difference(A, b));
  }, 0);
}

const polys = (prims: readonly Primitive[], id: string, kinds: string[], role?: string) =>
  prims.flatMap((p) =>
    p.source.elementId === id && kinds.includes(p.kind) && (!role || p.source.role === role) && 'polygon' in p
      ? [p.polygon]
      : [],
  );

describe(`${P}: trám procházející konstrukcí – šrafa obtéká, obrys s křížkem`, () => {
  it(`${P}: šrafa a výplň ŽB desky obtéká trám v desce`, () => {
    const { m, prims } = scene('medium');
    const slab = Object.values(m.elements).find((e) => e.category === 'slab')!;
    const [tram] = beamBy(m, 'beam');
    const t = section(m, scene().s, tram!);
    expect(t.length).toBe(1);
    const sl = polys(prims, slab.id, ['hatch', 'fill']);
    expect(sl.length).toBeGreaterThan(0);
    expect(overlap(sl, t)).toBeLessThan(1);
  });

  it.each(['coarse', 'medium', 'fine'] as const)(
    `${P}: trám v desce má celý obrys (uzavřený) a v hrubé a střední podrobnosti křížek – %s`,
    (detail) => {
      const { m, prims } = scene(detail);
      const [tram] = beamBy(m, 'beam');
      for (const ring of section(m, scene().s, tram!))
        ring.forEach((a, i) => {
          const b = ring[(i + 1) % ring.length] as Vec2;
          expect(onOutline(prims, { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 })).toBe(true);
        });
      const cross = prims.filter((p) => p.source.elementId === tram!.id && p.source.role === 'kříž průřezu');
      expect(cross.length).toBe(detail === 'fine' ? 0 : 2);
    },
  );

  it(`${P}: pozednice a vaznice oříznou krokev (průnik se nekreslí dvakrát), jejich obrys je celý`, () => {
    const { m, s: sec, prims } = scene('medium');
    const rafterIds = new Set(beamBy(m, 'rafter').map((b) => b.id));
    const rafterHatch = prims.flatMap((p) =>
      p.kind === 'hatch' && rafterIds.has(p.source.elementId ?? '') ? [p.polygon] : [],
    );
    expect(rafterHatch.length).toBeGreaterThan(0);
    for (const role of ['wallplate', 'purlin']) {
      const cut = beamBy(m, role).flatMap((b) => section(m, sec, b));
      expect(cut.length).toBe(2);
      expect(overlap(rafterHatch, cut)).toBeGreaterThanOrEqual(0);
      expect(overlap(rafterHatch, cut)).toBeLessThan(1);
      for (const ring of cut)
        ring.forEach((a, i) => {
          const b = ring[(i + 1) % ring.length] as Vec2;
          expect(onOutline(prims, { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 })).toBe(true);
        });
    }
  });

  it(`${P}: skladba střechy obtéká krokev a vaznici`, () => {
    const { m, prims } = scene('medium');
    const roof = Object.values(m.elements).find((e) => e.category === 'roof')!;
    const roofHatch = polys(prims, roof.id, ['hatch', 'fill']);
    const { s: sec } = scene();
    const beams = [...beamBy(m, 'rafter'), ...beamBy(m, 'purlin')].flatMap((b) => section(m, sec, b));
    expect(beams.length).toBeGreaterThan(0);
    expect(overlap(roofHatch, beams)).toBeLessThan(1);
  });
});

describe(`${P}: vaznice krovu z generátoru je v řezu celá (doplněk uživatele 2026-11-30)`, () => {
  it(`${P} / krov-vazby, Řez V1: skladba střechy (podhled pod krokvemi) obtéká vaznici, vaznice má celý obrys`, () => {
    const { m, s, prims } = scene('medium', 'krov-vazby');
    const roof = Object.values(m.elements).find((e) => e.category === 'roof')!;
    const purlins = beamBy(m, 'purlin').flatMap((b) => section(m, s, b));
    expect(purlins.length).toBe(2);
    expect(overlap(polys(prims, roof.id, ['hatch', 'fill']), purlins)).toBeLessThan(1);
    for (const ring of purlins)
      ring.forEach((a, i) => {
        const b = ring[(i + 1) % ring.length] as Vec2;
        expect(onOutline(prims, { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 })).toBe(true);
      });
    // Křížek vaznice (příčný řez dřevem) ve střední podrobnosti.
    const ids = new Set(beamBy(m, 'purlin').map((b) => b.id));
    expect(
      prims.filter((p) => ids.has(p.source.elementId ?? '') && p.source.role === 'kříž průřezu').length,
    ).toBe(4);
  });
});

describe(`${P}: AI vidí v obsahu řezu totéž co výkres`, () => {
  it(`${P} / základ 15: obsah řezu – kusy ŽB desky kolem trámu, trám celý`, () => {
    const { m, s } = scene();
    const [tram] = beamBy(m, 'beam');
    const slab = Object.values(m.elements).find((e) => e.category === 'slab')!;
    const { cut } = sectionContent(m, s);
    const beamRow = cut.find((r) => r.elementId === tram!.id)!;
    const slabRow = cut.find((r) => r.elementId === slab.id)!;
    // Trám uprostřed desky: kus desky má výřez (trám), trám je celý.
    expect(beamRow.pieces.length).toBe(1);
    expect(slabRow.pieces.some((p) => p.holes === 1)).toBe(true);
  });
});
