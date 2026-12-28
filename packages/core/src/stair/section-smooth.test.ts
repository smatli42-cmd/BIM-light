// Pohled na schodiště v řezu kreslí povrch, ne jeho dělení (fronta R1222-9): plošky šroubového podhledu, výseče
// oblouku a kusy rovného ramene se nerýsují, skutečné hrany uvnitř obrysu (podstupnice, okraj podhledu) ano.
import { describe, expect, it } from 'vitest';
import { createCoreRegistry } from '../commands/all.ts';
import { Editor } from '../commands/editor.ts';
import type { Vec2 } from '../geometry/index.ts';
import { sequentialIds } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { buildSample, findSample } from '../samples/index.ts';
import { drawSection } from '../section/draw.ts';
import { stairGeometry } from './geometry.ts';

const K = 'fronta R1222-9 / katalog-schodiste 27';
type Seg = readonly [Vec2, Vec2];

const sample = (key: string) => buildSample(findSample(key)!, sequentialIds());
const stairOf = (m: Model) => Object.values(m.stairs ?? {})[0]!;

function edges(m: Model, sectionId: string, role = 'pohledová hrana'): Seg[] {
  const id = stairOf(m).id;
  return drawSection(m, sectionId).primitives.flatMap((p) =>
    p.kind === 'line' && p.source.elementId === id && p.source.role === role
      ? [[p.points[0]!, p.points[1]!] as const]
      : [],
  );
}
const levels = (m: Model) => {
  const g = stairGeometry(m, stairOf(m));
  if (typeof g === 'string') throw new Error(g);
  return { treads: g.layout.treads.map((t) => t.z), rise: g.layout.runs[0]!.rise };
};
const flat = ([a, b]: Seg) => Math.abs(a.y - b.y) < 0.01 && Math.abs(a.x - b.x) > 100;
const upright = ([a, b]: Seg) => Math.abs(a.x - b.x) < 0.01;

describe(`${K}: pohled na schodiště bez hran dělení`, () => {
  it(`${K}: točité – podhled bez vodorovných čar po výsečích, zůstanou jen hrany stupňů`, () => {
    const m = sample('schodiste-rez-tocite');
    const s = Object.values(m.sections).find((x) => x.kind === 'section')!;
    const { treads, rise } = levels(m);
    const known = [0, treads.at(-1)! - rise, ...treads];
    const extra = edges(m, s.id)
      .filter(flat)
      .filter(([a]) => !known.some((z) => Math.abs(z - a.y) < 1));
    // Nejvýš hrana, kde podhled končí na svislém čele horního stupně.
    expect(new Set(extra.map(([a]) => Math.round(a.y))).size).toBeLessThanOrEqual(1);
  });

  it(`${K}: točité – podstupnice přivrácená k pohledu má oba svislé konce na výšku stupně`, () => {
    const m = sample('schodiste-rez-tocite');
    const s = Object.values(m.sections).find((x) => x.kind === 'section')!;
    const { treads, rise } = levels(m);
    const up = edges(m, s.id).filter(upright);
    // Druhý až šestý stupeň je čelem k pohledu.
    for (const z of treads.slice(1, 6)) {
      const own = up.filter(([a, b]) => {
        const [lo, hi] = [Math.min(a.y, b.y), Math.max(a.y, b.y)];
        return Math.abs(hi - z) < 1 && Math.abs(hi - lo - rise) < 1;
      });
      expect(new Set(own.map(([a]) => Math.round(a.x))).size).toBeGreaterThanOrEqual(2);
    }
  });

  it(`${K}: rovné rameno z boku – mezi stupni není svislá spára až do podhledu`, () => {
    const ed = new Editor(sample('schodiste-rovne'), {
      registry: createCoreRegistry(),
      newId: sequentialIds(5000),
    });
    const r = ed.execute('section.create', {
      start: { x: -500, y: 2500 },
      end: { x: 7500, y: 2500 },
      direction: 'right',
    });
    if (!r.ok) throw new Error(r.error.message);
    const { treads, rise } = levels(ed.model);
    const up = edges(ed.model, r.created[0]!).filter(upright);
    // Podstupnice každého stupně zůstane, delší svislá čára uvnitř ramene ne.
    expect(new Set(up.map(([a]) => Math.round(a.x))).size).toBeGreaterThanOrEqual(treads.length);
    const inner = up.filter(([a, b]) => Math.min(a.y, b.y) > 1 && Math.max(a.y, b.y) < treads.at(-1)! - 1);
    for (const [a, b] of inner) expect(Math.abs(a.y - b.y)).toBeLessThanOrEqual(rise + 1);
  });

  it.each(['schodiste-rovne', 'schodiste-u', 'schodiste-rez-tocite'])(
    `${K}: %s – řez s výškovým rozsahem uzavře schodiště čarou na hraně ořezu`,
    (key) => {
      const m = sample(key);
      const cut = 1300;
      for (const s of Object.values(m.sections))
        for (const range of [
          { bottom: -100, top: cut },
          { bottom: cut, top: 6000 },
        ]) {
          const cropped = { ...m, sections: { ...m.sections, [s.id]: { ...s, range } } };
          const onCut = edges(cropped, s.id).filter((e) => flat(e) && Math.abs(e[0].y - cut) < 0.01);
          expect(onCut.length, `${s.name} ${range.bottom}`).toBeGreaterThan(0);
        }
    },
  );
});
