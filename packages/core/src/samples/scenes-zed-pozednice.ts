// Testovací scéna – zeď pod pozednicí po vrstvách (navrh-podkrovi-detaily.md 1). Dva vymyšlené domky s nadezdívkou 1200
// a krovem z generátoru: zateplený (omítka 15, zdivo 300, izolace 150) a bez zateplení. U zatepleného má pravá okapová
// zeď nosnou vrstvu ke sklonu, takže je v jednom řezu vidět nová i dosavadní podoba. Příčka se štítem na ně navazuje.
import { vec } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { Sample, SampleContext } from './types.ts';

const KNEE = 1200;
const DEEP = 8000;

/** Domek s krovem a vnitřním rozměrem 7 × 8 m; `core` = vzdálenost vnějšího líce zdiva od vnitřního líce zdi. Vrací zdi. */
export function atticHouse(c: SampleContext, x: number, type: string, core: number): readonly Id[] {
  const height = { baseStoreyId: c.storeyId, baseOffset: 0, top: { kind: 'height', value: KNEE } };
  const wallIds = c.run('wall.chain', {
    ...{ storeyId: c.storeyId, typeId: c.type(type), closed: true, height },
    points: [vec(x, 0), vec(x, DEEP), vec(x + 7000, DEEP), vec(x + 7000, 0)],
  });
  const [roofId] = c.run('roof.create', {
    ...{ storeyId: c.storeyId, typeId: Object.values(c.model.roofTypes).find((t) => t.mark === 'R1')?.id },
    rect: { a: vec(x - core, -core), b: vec(x + 7000 + core, DEEP + core) },
    ...{ shape: 'gable', slope: 30, overhang: 600, refOffset: KNEE },
  });
  c.run('wall.attachRoof', { wallIds, roofId });
  c.run('roofFrame.create', { roofId, collarHeight: 2600 });
  return wallIds;
}

export const WALL_PLATE: Sample = {
  key: 'zed-pozednice',
  title: 'Zeď pod pozednicí: zdivo rovně, izolace pod bednění',
  kind: 'scena',
  date: '2027-01-01',
  description:
    'Dva domky s krovem. Obsah → Projekt → Řezy → Řez A: zateplený domek. Vlevo zdivo končí rovně pod pozednicí, izolace ' +
    'zdi jde až pod bednění a kolem pozednice je výplň; vpravo má zeď „Nosná vrstva u pozednice: ke sklonu“, tedy ' +
    'podobu z vydání 5. Řez B: domek bez zateplení. Zkus: vyber okapovou zeď → Výška a úroveň → Nosná vrstva u ' +
    'pozednice, Vrstvy vně nosné, Místo kolem pozednice. Přidej &3d.',
  build(c) {
    const first = atticHouse(c, 0, 'Obvodová zateplená 465', 315);
    atticHouse(c, 12000, 'Zdivo 300', 300);
    const styleId = Object.values(c.model.display.styles).find((s) => s.name === 'Projekt')?.id;
    const eaves = first.filter((id) => {
      const w = c.model.elements[id];
      return w?.category === 'wall' && Math.abs(w.path.start.x - w.path.end.x) < 1;
    });
    c.run('wall.setPlateDetail', { wallIds: eaves.slice(-1), core: 'slope' });
    for (const x of [0, 12000])
      c.run('section.create', { start: vec(x - 1700, 3800), end: vec(x + 8700, 3800), styleId });
  },
};
