// Šedý řez střech bez čar uvnitř plochy (hlášení uživatele 2027-01-02, ukázka vikýře ve Studii): hřeben, hranice vrstev
// ani styk vikýře s hlavní střechou nekreslí pohledové hrany a skladby dvou střech se nepřekrývají.
import { describe, expect, it } from 'vitest';
import type { Vec2 } from '../geometry/index.ts';
import { insideRing } from '../covering/clip-line.ts';
import { sequentialIds } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { buildSample, findSample } from '../samples/index.ts';
import { drawSection } from './draw.ts';

const P = 'hlášení uživatele 2027-01-02 / šedý řez střech';
const build = (key: string) => buildSample(findSample(key)!, sequentialIds());

function draw(m: Model, name: string, style: string) {
  const s = Object.values(m.sections).find((x) => x.name === name)!;
  const styleId = Object.values(m.display.styles).find((x) => x.name === style)!.id;
  return drawSection({ ...m, sections: { ...m.sections, [s.id]: { ...s, styleId } } }, s.id).primitives;
}

/** Body čar střech (pohledové hrany a obrys) uvnitř šedé plochy: z obou stran je řezaná střecha. */
function insideRoofs(m: Model, name: string, style: string): string[] {
  const roof = (id: string | undefined) => m.elements[id ?? '']?.category === 'roof';
  const ps = draw(m, name, style);
  // Plochy vždy ze Studie: Projekt řez nevyplňuje.
  const cut = draw(m, name, 'Studie').flatMap((p) =>
    p.kind === 'fill' && p.source.role === 'výplň řezu' && roof(p.source.elementId) ? [p.polygon] : [],
  );
  const filled = (q: Vec2) => cut.some((poly) => insideRing(q, poly));
  return ps.flatMap((p) => {
    if (p.kind !== 'line' || !roof(p.source.elementId)) return [];
    if (p.source.role !== 'obrys' && p.source.role !== 'pohledová hrana') return [];
    return p.points.slice(1).flatMap((b, i) => {
      const a = p.points[i] as Vec2;
      const len = Math.hypot(b.x - a.x, b.y - a.y);
      if (len < 0.1) return [];
      const n = { x: -(b.y - a.y) / len, y: (b.x - a.x) / len };
      const q = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
      const both = [0.3, -0.3].every((d) => filled({ x: q.x + n.x * d, y: q.y + n.y * d }));
      return both ? [`${p.source.role} ${q.x.toFixed()},${q.y.toFixed()}`] : [];
    });
  });
}

/** Ukázka okapu vikýřů, kde má střecha vikýřů tenčí skladbu (bez vrstev pod fólií). */
function thinDormers(): Model {
  const m = build('okap-vikyre');
  const main = Object.values(m.elements).find((e) => e.category === 'roof')!;
  const elements = { ...m.elements };
  const roofTypes = { ...m.roofTypes };
  const compositions = { ...m.compositions };
  for (const e of Object.values(m.elements)) {
    if (e.category !== 'roof' || e.id === main.id) continue;
    const type = m.roofTypes[e.typeId]!;
    const c = m.compositions[type.compositionId]!;
    const layers = c.layers.slice(3).map((l, i) => (i === 1 ? { ...l, function: 'core' as const } : l));
    compositions.thin = { ...c, id: 'thin', layers };
    roofTypes.thinType = { ...type, id: 'thinType', compositionId: 'thin' };
    elements[e.id] = { ...e, typeId: 'thinType' };
  }
  return { ...m, elements, roofTypes, compositions };
}

describe(`${P}`, () => {
  it(`${P}: hřeben a pokos vikýře nemají uvnitř plochy žádnou čáru, ve Studii ani v Projektu`, () => {
    const m = build('okap-vikyre');
    for (const style of ['Studie', 'Projekt'])
      expect(insideRoofs(m, 'Řez okapem podle střechy', style)).toEqual([]);
  });

  it(`${P}: tenčí střecha vikýře nezajede svou krytinou do hlavní střechy`, () => {
    expect(insideRoofs(thinDormers(), 'Řez okapem podle střechy', 'Studie')).toEqual([]);
  });

  it(`${P}: obrys, okraje za řezem a hranice vrstev v Projektu zůstanou`, () => {
    const m = build('okap-vikyre');
    const roles = (style: string) =>
      new Set(draw(m, 'Řez okapem podle střechy', style).map((p) => p.source.role));
    expect([...roles('Studie')]).toEqual(expect.arrayContaining(['obrys', 'pohledová hrana']));
    expect([...roles('Projekt')]).toEqual(
      expect.arrayContaining(['obrys', 'pohledová hrana', 'hranice vrstvy']),
    );
  });

  it(`${P}: sedlový vikýř si drží obrysy krokví a hřeben hlavní střechy`, () => {
    const m = build('vikyr');
    const beams = draw(m, 'Řez vikýřem', 'Studie').filter(
      (p) => p.source.role === 'obrys' && m.elements[p.source.elementId ?? '']?.category === 'beam',
    );
    expect(beams.length).toBeGreaterThan(3);
  });
});
