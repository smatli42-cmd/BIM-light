// Testovací scéna nábytku na míru N1 (docs/navrh-nabytek-na-miru.md): podkrovní pokoj se sedlovou střechou.
// U štítové zdi skříň A14 podle vzoru výkresu uživatele (820 × 1500 × 280, sokl 80, dvoukřídlá dvířka), pod
// šikminou u okapové zdi šatní skříň A12 (výška 2200 – nad šikminu, ořez rovinou střechy přijde s N1b).
// Jen příkazy z registru, data vymyšlená.
import { vec, type Vec2 } from '../geometry/index.ts';
import { wallNear } from '../cabinet/place.ts';
import type { Sample, SampleContext } from './types.ts';

const KNEE = 1200;
const OUTLINE: Vec2[] = [vec(0, 0), vec(6000, 0), vec(6000, 5000), vec(0, 5000)];

/** Podkrovní místnost: obvodové zdi s nadezdívkou a sedlová střecha (štíty vlevo a vpravo). */
export function attic(c: SampleContext) {
  const typeId = Object.values(c.model.roofTypes).find((t) => t.mark === 'R1')?.id ?? '';
  const wallIds = c.run('wall.chain', {
    storeyId: c.storeyId,
    typeId: c.type('Obvodová zateplená 465'),
    points: OUTLINE,
    closed: true,
    height: { baseStoreyId: c.storeyId, baseOffset: 0, top: { kind: 'height', value: KNEE } },
  });
  const [roofId] = c.run('roof.create', {
    storeyId: c.storeyId,
    typeId,
    outline: OUTLINE,
    shape: 'gable',
    slope: 40,
    overhang: 500,
    refOffset: KNEE,
  });
  if (roofId) c.run('wall.attachRoof', { wallIds, roofId });
}

/** Skříň zády ke stěně nejbližší bodu (natočení podle stěny). */
export function cabinetAt(c: SampleContext, p: Vec2, params: Record<string, unknown>) {
  const wall = wallNear(c.model, c.storeyId, p, 2000);
  if (!wall) throw new Error('Scéna nábytku: chybí stěna u skříně');
  return c.run('cabinet.create', { wallId: wall.id, point: p, ...params });
}

export const CABINET_SCENE: Sample = {
  key: 'nabytek',
  title: 'Nábytek na míru N1 – skříň z dílců, značka otevírání jako u oken, skříň pod šikminou',
  kind: 'scena',
  date: '2026-12-10',
  description:
    'Podkrovní pokoj se sedlovou střechou. U levé štítové zdi skříň A14 podle vzoru výkresu (820 × 1500 × 280, ' +
    'sokl 80, dvě police, dvoukřídlá dvířka otevíraná od krajů ke středu); pod šikminou u dolní zdi šatní ' +
    'skříň A12 (1600 × 2200 × 600, čtyři police). Zkus: Zobrazení › podrobnost hrubá / střední / jemná ' +
    '(obrys → korpus a dvířka se značkou otevírání → všechny dílce, zakryté čárkovaně); klikni na skříň – ' +
    'info box ukáže rozměry, role a dílce (klik na dílec ho vybere); změň počet dvířek nebo polic; &3d ' +
    'ukáže dílce. Nástroj Skříň: klik k zdi postaví skříň zády ke stěně. Řezy Pohled A14 ' +
    'a Řez A14: čelo s úhlopříčkami otevírání, police za dvířky čárkovaně, proříznuté dílce.',
  build(c) {
    attic(c);
    cabinetAt(c, vec(600, 2500), {
      width: 820,
      height: 1500,
      depth: 280,
      plinth: 80,
      shelves: 2,
      doors: 2,
      mark: 'A14',
      name: 'Úložná skříň',
    });
    cabinetAt(c, vec(3000, 700), {
      width: 1600,
      height: 2200,
      depth: 600,
      plinth: 80,
      shelves: 4,
      doors: 2,
      mark: 'A12',
      name: 'Šatní skříň pod šikminou',
    });
    // N2a: pohled na čelo A14 (rovina před skříní, díváme se ke štítu) a svislý řez jejím středem.
    c.run('section.create', {
      start: vec(1500, 1600),
      end: vec(1500, 3400),
      direction: 'left',
      name: 'Pohled A14',
    });
    c.run('section.create', {
      start: vec(1500, 2500),
      end: vec(-600, 2500),
      direction: 'left',
      name: 'Řez A14',
    });
  },
};

/** Šatní skříň s přihrádkami (editor skříně E2): tři sloupce, dvoje dvířka nad sebou, zásuvky pod otevřenými policemi. */
export function wardrobe(c: SampleContext) {
  const [id] = cabinetAt(c, vec(5400, 2500), {
    width: 1800,
    height: 2200,
    depth: 600,
    plinth: 80,
    mark: 'A20',
    name: 'Šatní skříň s přihrádkami',
  });
  if (!id) return;
  const run = (name: string, p: Record<string, unknown>) => c.run(name, { cabinetId: id, ...p });
  run('cabinet.splitSpace', { path: [], dir: 'cols', count: 3 });
  run('cabinet.setSpace', { path: [0], front: 'door', hinge: 'left', shelves: 4 });
  run('cabinet.splitSpace', { path: [1], dir: 'rows', frontOnly: true });
  run('cabinet.setSpace', { path: [1, 0], front: 'door', hinge: 'right', shelves: 1 });
  run('cabinet.setSpace', { path: [1, 1], front: 'door', hinge: 'right', shelves: 1 });
  run('cabinet.setSpaceSize', { path: [1, 0], size: 600 });
  run('cabinet.setSpaceSize', { path: [2], size: 450 });
  run('cabinet.splitSpace', { path: [2], dir: 'rows' });
  run('cabinet.setSpace', { path: [2, 0], front: 'drawers', drawers: 3 });
  run('cabinet.setSpaceSize', { path: [2, 0], size: 700 });
  run('cabinet.setSpace', { path: [2, 1], shelves: 3 });
  run('cabinet.setSpace', { path: [0], handle: { template: 'handleBar', params: { length: 160 } } });
  run('cabinet.setSpace', { path: [1, 0], handle: { template: 'handleBar', params: { length: 160 } } });
  run('cabinet.setSpace', { path: [1, 1], handle: { template: 'handleBar', params: { length: 160 } } });
  run('cabinet.setSpace', { path: [2, 0], handle: { template: 'handleKnob' } });
  run('cabinet.setSpace', { path: [1, 0], rail: true, shelves: 0 });
}

export const CABINET_EDITOR_SCENE: Sample = {
  key: 'editor-skrine',
  title: 'Editor skříně E2 – přihrádky, kóty-políčka, dvířka podle přihrádek',
  kind: 'scena',
  date: '2026-12-11',
  description:
    'Podkrovní pokoj se šatní skříní A20 u pravé štítové zdi: tři sloupce – vlevo dvířka a čtyři police, ' +
    'uprostřed dvoje dvířka nad sebou (dělení jen čela, horní 600 mm), vpravo sloupec 450 mm – dole tři ' +
    'zásuvky (700 mm), nahoře otevřené police. Zkus: dvojklik na skříň otevře editor; klik do přihrádky ji vybere, ' +
    'Tab vybere nadřazené dělení, Shift přidá další; klik na číslo kóty = políčko pro novou světlost; ' +
    'v panelu vpravo obsah (čelo, pant naložený / polonaložený / vložený, police, zásuvky), rozdělit, ' +
    'sloučit, srovnat na stejné. Ručně upravený dílec dostane zámek 🔒.',
  build(c) {
    attic(c);
    wardrobe(c);
  },
};
