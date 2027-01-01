// Nález z vydání 6 (1. 1. 2027): „Složit zpět na vikýř“ u ručně složeného vikýře má říct, která stěna, která míra a o kolik
// nesedí. Míry jsou vymyšlené.
import { describe, expect, it } from 'vitest';
import { vec } from '../geometry/index.ts';
import type { Roof } from '../roof/types.ts';
import type { Wall } from '../wall/types.ts';
import { fixture } from '../testing/fixture.ts';
import { dormerElements, dormerHoles } from './generate.ts';
import { composeDormer } from './compose.ts';
import type { Model } from '../model/types.ts';

const N = 'nález z vydání 6 / složit zpět';

function scene(width = 3000, shape: 'gable' | 'hip' = 'gable') {
  const f = fixture();
  const [roofId] = f.run('roof.create', {
    ...{ storeyId: f.storeyId, typeId: 'roof-type-tiles-240', shape, slope: 30, refOffset: 1200 },
    ...{ rect: { a: vec(0, 0), b: vec(16000, 10000) }, overhang: 500 },
  });
  const [id = ''] = f.run('dormer.create', {
    ...{ roofId, edge: 0, along: 8000, width, front: 'facade', eaveDistance: 0, frontHeight: 2700 },
    ...{ roofTo: 'slope', slope: 5, overhangFront: 400, window: false },
  });
  const all = [...dormerElements(f.model, id), ...dormerHoles(f.model, id)];
  const ids = Object.fromEntries(all.map((e) => [e.generator?.key, e.id])) as Record<string, string>;
  f.run('dormer.detach', { dormerIds: [id] });
  const why = (m: Model = f.model) => {
    let n = 0;
    const r = composeDormer(m, ids['roof']!, () => `novy${n++}`);
    return typeof r === 'string' ? r : 'složeno';
  };
  const wall = (key: string) => f.model.elements[ids[key]!] as Wall;
  /** Model s jinými díly (jako by je uživatel nakreslil ručně). */
  const withParts = (parts: Record<string, object>): Model => ({
    ...f.model,
    elements: {
      ...f.model.elements,
      ...Object.fromEntries(
        Object.entries(parts).map(([k, p]) => [ids[k], { ...f.model.elements[ids[k]!], ...p }]),
      ),
    } as Model['elements'],
  });
  const shifted = (key: string, dx: number, dy = 0) => {
    const { start, end } = wall(key).path;
    const at = (p: { x: number; y: number }) => vec(p.x + dx, p.y + dy);
    return { path: { kind: 'line', start: at(start), end: at(end) } };
  };
  return { f, ids, why, wall, withParts, shifted };
}

describe(N, () => {
  it(`${N}: čelo na místě, ale nepřipojené ke střeše – hláška řekne která stěna a co udělat`, () => {
    const { f, ids, why, wall } = scene();
    f.run('wall.detachRoof', { wallIds: [ids['front']] });
    const type = f.model.wallTypes[wall('front').typeId]!.name;
    expect(why()).toBe(
      `Chybí čelo vikýře. Čelo vikýře: stěna na tom místě (${type}, délka 3000 mm) není připojená ke střeše vikýře (Připojit ke střeše)`,
    );
  });

  it(`${N}: čelo moc daleko od kraje střechy – hláška řekne o kolik`, () => {
    const { why, withParts, shifted } = scene();
    const text = why(withParts({ front: shifted('front', 0, -450) }));
    expect(text).toContain('Chybí čelo vikýře');
    expect(text).toContain('je 450 mm od kraje střechy vikýře, smí nejvýš 300 mm');
  });

  it(`${N}: liší se víc než tři díly – hláška vypíše díl, míru a rozdíl`, () => {
    const s = scene();
    const roof = s.f.model.elements[s.ids['roof']!] as Roof;
    const outline = roof.outline.map((p) => (p.y > 1000 ? vec(p.x, p.y - 500) : p));
    const text = s.why(
      s.withParts({
        front: s.shifted('front', 0, -120),
        cheekA: s.shifted('cheekA', 200),
        cheekB: s.shifted('cheekB', -200, 100),
        roof: { outline },
      }),
    );
    expect(text).toContain('liší se víc než tři z pěti');
    expect(text).toMatch(/Čelo vikýře: vnější líc od okapu -120 mm, vychází 0 mm \(rozdíl 120 mm\)/);
    expect(text).toMatch(/Levá bočnice: odsazení vnějšího líce od kraje vikýře 200 mm, vychází 0 mm/);
    expect(text).toMatch(/Pravá bočnice: odsazení vnějšího líce od kraje vikýře 200 mm/);
    expect(text).toMatch(/Střecha vikýře: zadní hrana od okapu \d+ mm, vychází \d+ mm \(rozdíl 500 mm\)/);
  });

  it(`${N}: široký vikýř s kratší střechou – hláška řekne, proč šířka z modelu nevychází`, () => {
    // Nejširší vikýř, který se pod nároží vejde; ručně rozšířený a se zkrácenou střechou, takže v modelu do roviny dobíhá.
    const s = scene(5000, 'hip');
    const roof = s.f.model.elements[s.ids['roof']!] as Roof;
    const deep = Math.max(...roof.outline.map((p) => p.y));
    const half = 8000 - deep + 400;
    const x = (v: number) => (v < 8000 ? 8000 - half : 8000 + half);
    const wide = (p: { x: number; y: number }) => vec(x(p.x), p.y);
    const path = (key: string) => {
      const { start, end } = s.wall(key).path;
      return { path: { kind: 'line', start: wide(start), end: wide(end) } };
    };
    const m = s.withParts({
      ...{ front: path('front'), cheekA: path('cheekA'), cheekB: path('cheekB') },
      roof: { outline: roof.outline.map((p) => wide(p.y > 1000 ? vec(p.x, p.y - 500) : p)) },
    });
    const hole = m.slabOpenings[s.ids['hole']!]!;
    const text = s.why({
      ...m,
      slabOpenings: { [hole.id]: { ...hole, outline: hole.outline.map(wide) } },
    });
    expect(text).toMatch(/může být široký nejvýš \d+ mm/);
    expect(text).toContain(
      `V modelu se šířka ${Math.round(2 * half)} mm vejde jen proto, že střecha vikýře končí o 500 mm dřív`,
    );
    expect(text).toMatch(/Střecha vikýře: zadní hrana od okapu \d+ mm, vychází \d+ mm \(rozdíl 500 mm\)/);
  });
});
