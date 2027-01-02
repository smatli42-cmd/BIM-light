// Krov nad zdmi v šedém řezu Studie (noční zkouška výstupů 2. 1. 2027, docs/revize/2027-01-02-zkouska-novinek.md):
// souměrný dům má souměrnou kresbu i u pozednic a skulina ve výplni tenčí než 1 mm nemá kolem sebe čáru.
// Vymyšlené domky z ukázky „Zeď pod pozednicí“.
import { describe, expect, it } from 'vitest';
import { vec } from '../geometry/index.ts';
import { sequentialIds, type Id } from '../ids/index.ts';
import { buildSample, findSample } from '../samples/index.ts';
import { atticHouse } from '../samples/scenes-zed-pozednice.ts';
import { drawSection } from './draw.ts';
import { mirrored, missingLines, strayLines, toneDrawing } from '../testing/one-tone-fixture.ts';

const P = 'zkouška výstupů 2027-01-02 / šedý řez u pozednic';
type Core = 'flat' | 'slope';

/** Domek široký 7 m s osou x = 3500; řez napříč má počátek v ose, aby šel zrcadlit. */
function drawn(type: string, core: number, detail?: Core) {
  const ids: Id[] = [];
  const m = buildSample(
    {
      ...{ key: 'domek', title: 'Domek', kind: 'scena', date: '2027-01-02', description: '' },
      build(c) {
        const wallIds = atticHouse(c, 0, type, core).filter((id) => {
          const w = c.model.elements[id];
          return w?.category === 'wall' && Math.abs(w.path.start.x - w.path.end.x) < 1;
        });
        if (detail) c.run('wall.setPlateDetail', { wallIds, core: detail });
        ids.push(...c.run('section.create', { start: vec(-3500, 3800), end: vec(10500, 3800) }));
      },
    },
    sequentialIds(),
  );
  const d = toneDrawing(m, ids[0]!, 'Studie');
  const to = (q: { x: number; y: number }) => ({ x: q.x - 7000, y: q.y });
  return {
    m,
    d: {
      fills: d.fills.map((f) => ({ ...f, ring: f.ring.map(to) })),
      lines: d.lines.map((l) => ({ ...l, a: to(l.a), b: to(l.b) })),
    },
  };
}

const HOUSES = [
  ['Obvodová zateplená 465', 315],
  ['Zdivo 300', 300],
] as const;

describe(P, () => {
  it(`${P}: levá a pravá strana jsou stejné a čára uvnitř šedé není`, () => {
    for (const [type, core] of HOUSES)
      for (const detail of [undefined, 'slope'] as const) {
        const { m, d } = drawn(type, core, detail);
        expect(strayLines(m, d), `${type} ${detail}`).toEqual([]);
        expect(missingLines(d, mirrored(d)), `${type} ${detail} zrcadlo`).toEqual([]);
      }
  });

  it(`${P}: obrys záchodu z krátkých úseček zůstane celý`, () => {
    const m = buildSample(findSample('koupelna')!, sequentialIds());
    const sec = Object.values(m.sections).find((s) => s.name === 'Řez WC kombi')!;
    const outline = (style: string) => {
      const styleId = Object.values(m.display.styles).find((x) => x.name === style)!.id;
      const s = { ...sec, styleId, local: {} };
      const ps = drawSection({ ...m, sections: { ...m.sections, [sec.id]: s } }, sec.id).primitives;
      return ps.flatMap((p) => {
        if (p.kind !== 'line' || p.source.role !== 'obrys') return [];
        return m.items[p.source.elementId ?? ''] ? [p.points] : [];
      });
    };
    expect(outline('Studie').length).toBeGreaterThan(0);
    expect(outline('Studie')).toEqual(outline('Projekt'));
  });
});
