// Scéna podhledu v podkroví (návrh podhledů, etapa P10): tři pokoje pod jednou sedlovou střechou 40°, v každém vede podhled
// jinudy – po krokvích, pod kleštinami a s předstěnou. Míry pokoje jsou z makety.
import { vec } from '../geometry/index.ts';
import { roofUndersideOf, zAt } from '../wall-roof/underside.ts';
import type { Sample, SampleContext } from './types.ts';

const [WIDTH, LENGTH, KNEE] = [5200, 4000, 900];
/** Rošt a deska pod krokvemi se sklonem 40° svisle (mm). */
const UNDER = 39.5 / Math.cos((40 * Math.PI) / 180);
/** Příčka mezi pokoji (mm). */
const WALL = 125;
const ROOMS = [
  { name: 'Pracovna, pod krokvemi', attic: 'rafters' },
  { name: 'Ložnice, s kleštinami', attic: 'collar' },
  { name: 'Dětský pokoj, s předstěnou', attic: 'front' },
] as const;

/** Zvedne střechu tak, aby viditelné kolínko mělo přesně 900 mm. */
function setKnee(c: SampleContext, roofId: string, refOffset: number): void {
  const low = Math.min(...roofUndersideOf(c.model, roofId).map((p) => zAt(p, vec(0, LENGTH / 2))));
  c.run('roof.update', { roofIds: [roofId], refOffset: refOffset + KNEE + UNDER - low });
}

/** Kleštiny nad vodorovnou částí: podhled se na ně zavěsí. */
function collars(c: SampleContext, y: number): void {
  for (const dy of [-1350, -450, 450, 1350])
    c.run('beam.create', {
      ...{ storeyId: c.storeyId, role: 'collar' },
      ...{ start: { x: 1700, y: y + dy, z: 2720 }, end: { x: WIDTH - 1700, y: y + dy, z: 2720 } },
    });
}

export const CEILING_ATTIC: Sample = {
  key: 'podhledy-podkrovi',
  title: 'Podhledy: podkroví',
  description:
    'Tři pokoje šířky 5 200 pod střechou 40° s kolínkem 900: podhled pod krokvemi, s vodorovnou částí 2 500 pod kleštinami a ' +
    's předstěnou 600. Otevři pohled „Podhledy 1.NP“ nebo řez A, klikni do ložnice a v části Kudy podhled vede ' +
    'zkus všechny tři obrázky. Když změníš sklon nebo výšku střechy, podhled jde s ní. Zlomy jsou ve výpisu v metrech.',
  kind: 'scena',
  date: '2026-12-29',
  build(c) {
    const { storeyId } = c;
    const total = LENGTH * ROOMS.length + WALL * (ROOMS.length - 1);
    const outer = c.run('wall.rectangle', {
      ...{ storeyId, typeId: c.type('Zdivo 300'), a: vec(0, 0), b: vec(WIDTH, total) },
    });
    const inner = ROOMS.slice(1).flatMap((_, i) => {
      const y = (i + 1) * LENGTH + i * WALL;
      return c.run('wall.create', {
        ...{ storeyId, typeId: c.type('Příčka 125'), side: 'left', autoConnect: true },
        path: { kind: 'line', start: vec(0, y), end: vec(WIDTH, y) },
      });
    });
    const [roofId = ''] = c.run('roof.create', {
      ...{ storeyId, typeId: 'roof-type-cold-160', shape: 'gable', slope: 40, refOffset: 1300 },
      rect: { a: vec(-700, -500), b: vec(WIDTH + 700, total + 500) },
    });
    setKnee(c, roofId, 1300);
    c.run('wall.attachRoof', { wallIds: [...outer, ...inner].filter((id) => c.model.elements[id]), roofId });
    ROOMS.forEach(({ name, attic }, i) => {
      const y = i * (LENGTH + WALL) + LENGTH / 2;
      const [roomId = ''] = c.run('room.create', { storeyId, point: vec(WIDTH / 2, y) });
      c.run('room.update', { roomId, name });
      if (attic !== 'rafters') collars(c, y);
      c.run('ceiling.create', { roomId, attic, ...(attic !== 'rafters' && { clearHeight: 2500 }) });
      const style = Object.values(c.model.display.styles).find((s) => s.name === 'Projekt');
      c.run('section.create', {
        ...{ start: vec(-1500, y), end: vec(WIDTH + 1500, y), scale: 50 },
        ...(style && { styleId: style.id }),
      });
    });
    c.run('view3d.create', {
      name: 'Podkroví zevnitř',
      camera: {
        ...{ projection: 'perspective', focalLength: 18, aspect: 1.5 },
        ...{ position: { x: 2600, y: 4500, z: 1500 }, target: { x: 2300, y: 7500, z: 1700 } },
      },
    });
  },
};
