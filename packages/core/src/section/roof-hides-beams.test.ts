import { describe, expect, it } from 'vitest';
import type { Vec2 } from '../geometry/index.ts';
import { sequentialIds } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { roofProjection } from '../roof/section.ts';
import { allRoofs } from '../roof/queries.ts';
import { buildSample, findSample } from '../samples/index.ts';
import { drawSection } from './draw.ts';
import { effectiveFrame } from './frame.ts';
import { inside, occluder } from './occlude.ts';
import { ringsOf } from './pieces.ts';

const H = 'hlášení uživatele 2026-11-30 / pohled';

function view(key: string, name: string) {
  const m = buildSample(findSample(key)!, sequentialIds());
  const s = Object.values(m.sections).find((x) => x.name.includes(name))!;
  return { m, s, prims: drawSection(m, s.id).primitives };
}

/**
 * Přivrácené roviny střech (nejbližší rovina každé střechy, ne střechy celé schované za jinou) – bod hluboko
 * uvnitř je jistě za střechou. Otvor ve střeše (vikýř) zůstane otvorem.
 */
function roofAreas(m: Model, s: ReturnType<typeof view>['s']) {
  const f = effectiveFrame(m.sectionPresets, s);
  const near = allRoofs(m).flatMap((r) => {
    const ps = roofProjection(m, r, f, s.range).sort((a, b) => a.depth - b.depth);
    return ps[0] ? [{ id: r.id, p: ps[0] }] : [];
  });
  const front = Math.min(...near.map((x) => x.p.depth));
  return near.filter((x) => x.p.depth < front + 500).map((x) => occluder(x.id, 0, ringsOf(x.p.shapes)));
}

const deep = (o: ReturnType<typeof occluder>, p: Vec2, e: number) =>
  [
    [0, 0],
    [e, 0],
    [-e, 0],
    [0, e],
    [0, -e],
  ].every(([x, y]) => inside(o, { x: p.x + (x as number), y: p.y + (y as number) }));

/**
 * Střecha, pod kterou trám leží: střecha jeho generátoru krovu (krokve vikýře patří střeše vikýře);
 * ručně kreslený trám ('*') se hlídá pod každou střechou.
 */
function roofOfBeam(m: Model, id: string): string | undefined {
  const el = m.elements[id];
  if (el?.category !== 'beam') return undefined;
  const g = el.generator?.generatorId;
  return g ? m.roofFrames[g]?.roofId : '*';
}

function beamEdgesUnderRoof(key: string, name: string): number {
  const { m, s, prims } = view(key, name);
  const roofs = roofAreas(m, s);
  return prims.filter((p) => {
    if (p.kind !== 'line' || p.source.role !== 'pohledová hrana') return false;
    const roofId = roofOfBeam(m, p.source.elementId ?? '');
    if (!roofId) return false;
    const [a, b] = p.points as [Vec2, Vec2];
    const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
    return roofs.some((o) => (roofId === '*' || o.elementId === roofId) && deep(o, mid, 30));
  }).length;
}

describe(`${H}: krokve a trámy krovu pod střechou nejsou vidět`, () => {
  it.each([
    ['krov', 'Jižní'],
    ['krov-vazby', 'Jižní'],
    ['krov-vazby', 'Severní'],
    ['vikyr', 'Jižní'],
    ['krov-pohled-zakryt', 'Jižní'],
    ['krov-pohled-zakryt', 'Severní'],
  ])(`${H} / %s, pohled %s: žádná hrana trámu uvnitř plochy střechy`, (key, name) => {
    expect(beamEdgesUnderRoof(key, name)).toBe(0);
  });

  it(`${H} / vikyr, pohled Jižní: přední rovina střechy zakryje zadní rovinu i zadní vikýř`, () => {
    const { m, s, prims } = view('vikyr', 'Jižní');
    const roofs = roofAreas(m, s);
    const front = new Set(roofs.map((o) => o.elementId));
    // Hrany zadní roviny téže střechy a střech celých za ní (zadní vikýř); střecha vikýře vpředu je vidět.
    const hidden = prims.filter((p) => {
      if (p.kind !== 'line' || p.source.role !== 'pohledová hrana') return false;
      const id = p.source.elementId ?? '';
      if (m.elements[id]?.category !== 'roof') return false;
      const [a, b] = p.points as [Vec2, Vec2];
      const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
      return roofs.some((o) => (o.elementId === id || !front.has(id)) && deep(o, mid, 30));
    });
    expect(hidden.length).toBe(0);
  });

  it(`${H} / krov-vazby, řez V1: řezaná vazba i krov za rovinou řezu zůstanou vidět`, () => {
    const { m, prims } = view('krov-vazby', 'Řez V1');
    const beam = (role: string) =>
      prims.filter(
        (p) => p.source.role === role && m.elements[p.source.elementId ?? '']?.category === 'beam',
      );
    expect(beam('obrys').length).toBeGreaterThan(0);
    // Krov za rovinou řezu pod střechou je zevnitř vidět (sloupky, kleštiny, vaznice). Krokve uvnitř skladby
    // střechy zakryje střecha za řezem (průmět těles, hlášení uživatele 2026-12-01 – vikýř v řezu): 322 → 133 m;
    // typ bez podbití (fronta-pripominek PR1209-2) nechá vidět konce krokví v přesahu (134 m), ty ale zakryje
    // pás krokví skladby v přesahu (navrh-presah-krokve): 133 m. Krokvím levé strany chybělo čelo u okapu,
    // pravé ho měly (revize 2026-12-24 RD-113, ztracený roh obrysu): 142 m.
    const length = beam('pohledová hrana').reduce((sum, p) => {
      if (p.kind !== 'line') return sum;
      return (
        sum +
        p.points.slice(1).reduce((t, q, i) => t + Math.hypot(q.x - p.points[i]!.x, q.y - p.points[i]!.y), 0)
      );
    }, 0);
    expect(Math.round(length / 1000)).toBe(142);
  });

  it(`${H} / krov, pohled Jižní: krokve pod okapem (mimo plochu střechy) se kreslí dál`, () => {
    const { m, prims } = view('krov', 'Jižní');
    const beams = prims.filter(
      (p) =>
        p.kind === 'line' &&
        p.source.role === 'pohledová hrana' &&
        m.elements[p.source.elementId ?? '']?.category === 'beam',
    );
    expect(beams.length).toBeGreaterThan(0);
  });
});
