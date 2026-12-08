// Testovací scéna opravy 2026-12-09 (hlášení uživatele): monolitické rameno navazuje na podestu jedním tělesem –
// spodní líc ramene přejde do spodního líce podesty v průsečíku (bez zubu) a 3D kreslí jen skutečné hrany tvaru,
// ne spáry mezi stupni. Dvě dvouramenná schodiště s podestou na podkladní desce bez stěn (ať je 3D vidět): vlevo typ Monolitické,
// vpravo ŽB deska s dřevěným obkladem. Jen příkazy z registru, data vymyšlená.
import { vec } from '../geometry/index.ts';
import type { Sample, SampleContext } from './types.ts';

function uStair(c: SampleContext, x: number): string {
  const [id = ''] = c.run('stair.createPreset', {
    storeyId: c.storeyId,
    shape: 'U-landing',
    origin: vec(x, 900),
    direction: 0,
    turn: 'left',
    width: 1000,
    gap: 100,
    railings: 'left',
  });
  return id;
}

export const STAIR_LANDING_BODY_SCENE: Sample = {
  key: 'schodiste-podesta-teleso',
  title: 'Schodiště – rameno a podesta jedno těleso (řez bez zubu, 3D bez spár)',
  kind: 'scena',
  date: '2026-12-09',
  description:
    'Dvě dvouramenná schodiště s mezipodestou 9 + 9 × 166,7/296: vlevo typ Monolitické, vpravo ŽB deska ' +
    's dřevěným obkladem. Zkus: 1) Řezy „… – schodiště“: spodní líc ramene se v průsečíku zalomí do spodního ' +
    'líce podesty – dřív rameno končilo svislou hranou 150–190 mm pod podestou (zub) a u obkladu zbyla mezera ' +
    '20 mm pod první podstupnicí druhého ramene. 2) 3D: boky a podhled ramen jsou jedna plocha – žádné šikmé čáry ' +
    'po stupních ani svislé dělení; hrana je jen tam, kde se tvar láme (hrany stupňů, zalomení u podesty). ' +
    'Totéž platí pro zábradlí, točité a ocelové schodiště.',
  build(c) {
    c.run('storey.create', { name: '2.NP', elevation: 3000, height: 3000 });
    // Jen podkladní deska; strop ani stěny ne, ať je schodiště ve 3D vidět.
    const rect = { a: vec(0, 0), b: vec(9000, 5000) };
    c.run('slab.create', {
      storeyId: c.storeyId,
      typeId: c.slabType('ŽB základová deska 300'),
      rect,
      topOffset: 0,
    });
    const left = uStair(c, 900);
    const right = uStair(c, 4900);
    c.run('stair.setAssembly', { stairId: right, from: 'zb-deska-obklad' });
    c.run('view.setDetail', { viewId: c.viewId, detail: 'fine' });
    c.run('stair.section', { stairId: left });
    c.run('stair.section', { stairId: right });
  },
};
