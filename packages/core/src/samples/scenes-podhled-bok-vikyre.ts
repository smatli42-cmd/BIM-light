// Testovací scéna – podhled pod boční zdí vikýře (bod 5 nálezů ze skutečného projektu): dva stejné zděné vikýře, levý živý,
// pravý odpojený, oba s rovným stropem a kaslíkem na trámu. Jen příkazy z registru, vymyšlený dům.
import { vec } from '../geometry/index.ts';
import { CEILING_TYPE_ID } from '../slab-roof/library.ts';
import type { Sample, SampleContext } from './types.ts';

/** Délka a hloubka domu, tloušťka obvodové zdi a světlá výška. */
const [L, D, T, CEILING] = [18000, 14000, 465, 2700] as const;
/** Středy vikýřů a jejich šířka. */
const [LEFT, RIGHT, WIDE] = [5000, 13000, 4000] as const;

/** Dům s nadezdívkou 1 200, střechou 22° a rovným stropem +2 700. */
function attic(c: SampleContext): string {
  const { storeyId } = c;
  const walls = c
    .run('wall.chain', {
      ...{ storeyId, typeId: c.type('Obvodová zateplená 465'), closed: true },
      height: { baseStoreyId: storeyId, baseOffset: 0, top: { kind: 'height', value: 1200 } },
      points: [vec(T, T), vec(T, D - T), vec(L - T, D - T), vec(L - T, T)],
    })
    .filter((id) => c.model.elements[id]?.category === 'wall');
  const [roofId = ''] = c.run('roof.create', {
    ...{ storeyId, typeId: 'roof-type-tiles-240', shape: 'gable', slope: 22, overhang: 600, refOffset: 1200 },
    rect: { a: vec(0, 0), b: vec(L, D) },
  });
  c.run('wall.attachRoof', { wallIds: walls, roofId });
  return roofId;
}

/** Zděné vikýře v líci fasády; pravý se odpojí. */
function dormers(c: SampleContext, roofId: string): void {
  const wallType = c.type('Obvodová zateplená 465');
  const [typeId] = c.run('dormerType.create', {
    ...{ name: 'Zděný', frontWallTypeId: wallType, cheekWallTypeId: wallType },
  });
  const [, right = ''] = [LEFT, RIGHT].map(
    (along) =>
      c.run('dormer.create', {
        ...{ typeId, roofId, edge: 0, along, width: WIDE, front: 'facade', eaveDistance: 0 },
        ...{ frontHeight: 3000, roofTo: 'slope', slope: 3, flatCeiling: true, clearHeight: CEILING },
        window: { count: 1, template: 'okno-2k', sill: 900 },
      })[0],
  );
  c.run('dormer.detach', { dormerIds: [right] });
}

/** Rovný strop napojený na šikminu a trám s kaslíkem v jejich lomu. */
function ceiling(c: SampleContext, roofId: string): void {
  const { storeyId } = c;
  const [slabId = ''] = c.run('slab.create', {
    ...{ storeyId, typeId: CEILING_TYPE_ID, slabFunction: 'ceiling', topOffset: CEILING + 214 },
    rect: { a: vec(T, 3000), b: vec(L - T, D - 3000) },
  });
  c.run('slab.joinRoof', { slabId, roofId });
  const [typeId] = c.run('beamType.create', { name: 'Vaznice 150/200', width: 150, height: 200 });
  const at = (x: number) => ({ x, y: 3400, z: CEILING - 151 });
  const ends = { start: at(500), end: at(L - 500) };
  const beamIds = c.run('beam.create', { storeyId, role: 'beam', typeId, vAlign: 'bottom', ...ends });
  c.run('beamBox.create', { beamIds });
}

export const CHEEK_LINING_SCENE: Sample = {
  key: 'podhled-bok-vikyre',
  title: 'Podhled pod boční zdí vikýře – šikmina, rovný strop a kaslík jdou pod zdí dál',
  kind: 'scena',
  date: '2027-01-01',
  beside: 'Zdola: boční zeď a kaslík',
  description:
    'Dva stejné zděné vikýře, pravý je odpojený. Zkus: 1) Obsah → Řezy → Řez v tloušťce boční zdi: sádrokarton je pod zdí ' +
    'souvislý, kaslík je uzavřený a zeď začíná nad ním. 2) Řez těsně vedle zdi: podhled je stejný. 3) Řez odpojeným ' +
    'vikýřem: totéž. 4) 3D vedle ukazuje roh zdola, spodek zdi není vidět.',
  build(c) {
    const roofId = attic(c);
    dormers(c, roofId);
    ceiling(c, roofId);
    c.run('room.create', { storeyId: c.storeyId, point: vec(9000, 7000), name: 'Podkroví' });
    const styleId = Object.values(c.model.display.styles).find((s) => s.name === 'Projekt')?.id;
    const cut = (x: number, name: string) =>
      c.run('section.create', { start: vec(x, -2000), end: vec(x, 8000), styleId, name });
    cut(LEFT - WIDE / 2 + 200, 'Řez v tloušťce boční zdi');
    cut(LEFT - WIDE / 2 - 60, 'Řez těsně vedle zdi');
    cut(RIGHT - WIDE / 2 + 200, 'Řez odpojeným vikýřem');
    c.run('view3d.create', {
      name: 'Zdola: boční zeď a kaslík',
      camera: {
        ...{ projection: 'perspective', focalLength: 24, aspect: 1.4 },
        ...{ position: { x: 5200, y: 6200, z: 1300 }, target: { x: 3100, y: 2600, z: 2400 } },
      },
    });
  },
};
