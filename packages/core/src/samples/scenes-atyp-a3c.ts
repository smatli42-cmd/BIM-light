// Testovací scéna atypu A3c (navrh-atyp-nabytek-2 kap. 5 A3 bod 5, STAV-nabytek-atyp.md A3c): kuchyňská sestava
// se styly čel – K1 zásuvky a dvířka ve sdíleném stylu „Rámová – dub“ (pokos, výplň deska 6), K2 dvířka
// „Rámová se sklem“, K3 dvoukřídlá dvířka „Rámová s lamelami“. Jen příkazy z registru.
import { vec } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { Sample, SampleContext } from './types.ts';

function cabinet(c: SampleContext, x: number, mark: string, name: string): Id {
  const [id] = c.run('cabinet.create', {
    storeyId: c.storeyId,
    point: vec(x, 300),
    ...{ width: 600, height: 900, depth: 560, shelves: 1, doors: 0 },
    mark,
    name,
  });
  return id as Id;
}

/** K1: dvě zásuvky dole, dvířka nahoře – obě pole jedním stylem. */
function drawersAndDoor(c: SampleContext): void {
  const id = cabinet(c, 300, 'K1', 'Zásuvky a dvířka – dub');
  c.run('cabinet.splitSpace', { cabinetId: id, path: [], dir: 'rows', count: 2 });
  c.run('cabinet.setSpace', { cabinetId: id, path: [0], front: 'drawers', drawers: 2 });
  c.run('cabinet.setSpace', { cabinetId: id, path: [1], front: 'door', hinge: 'left' });
  c.run('cabinet.setFrontStyle', { cabinetId: id, path: [0], template: 'ramove-dub' });
  c.run('cabinet.setFrontStyle', { cabinetId: id, path: [1], template: 'ramove-dub' });
}

export const ATYP_A3C_SCENE: Sample = {
  key: 'a3c',
  title: 'Atyp A3c – styly čel: rámová dub, se sklem, s lamelami',
  kind: 'scena',
  date: '2026-12-17',
  description:
    'Kuchyňská sestava: K1 zásuvky a dvířka ve sdíleném stylu Rámová – dub (vlysy 60 na pokos, výplň deska ' +
    '6 mm), K2 Rámová se sklem, K3 dvoukřídlá Rámová s lamelami. Zkus (?flags=a3c): vyber K1 › Upravit ' +
    'v editoru › vyber dvířka › Styl čela – změň Svislé vlysy na 80 nebo Spoj na tupý / na čep: změní se ' +
    'dvířka i obě čela zásuvek (pohled, řez, 3D, seznam dílců: vlys svislý / vodorovný, výplň deska). ' +
    'Styl „bez stylu“ vrátí hladké čelo.',
  build(c) {
    c.run('wall.chain', {
      storeyId: c.storeyId,
      typeId: c.type('Zdivo 300'),
      points: [vec(-300, -300), vec(2700, -300), vec(2700, 1500), vec(-300, 1500)],
      closed: true,
    });
    drawersAndDoor(c);
    const k2 = cabinet(c, 900, 'K2', 'Dvířka se sklem');
    c.run('cabinet.setSpace', { cabinetId: k2, path: [], front: 'door', hinge: 'right' });
    c.run('cabinet.setFrontStyle', { cabinetId: k2, path: [], template: 'ramove-sklo' });
    const k3 = cabinet(c, 1500, 'K3', 'Dvířka s lamelami');
    c.run('cabinet.setSpace', { cabinetId: k3, path: [], front: 'doors' });
    c.run('cabinet.setFrontStyle', { cabinetId: k3, path: [], template: 'ramove-lamely' });
  },
};
