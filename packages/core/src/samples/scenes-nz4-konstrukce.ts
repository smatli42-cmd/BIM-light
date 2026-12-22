// Testovací scéna NZ4 – vrstvené konstrukce řízené položkami kresby (návrh nastavení zobrazení, akceptační list
// NZ4): dům se zateplenými stěnami, nosnou zdí, příčkou, podlahou na ŽB desce, sedlovou střechou a trámy; styl
// Studie s vrstvami a šrafou a dva stejné řezy – celá skladba a jen jádro. Jen příkazy, data vymyšlená.
import { vec } from '../geometry/index.ts';
import { rect } from './scene-helpers.ts';
import type { Sample, SampleContext } from './types.ts';

const [W, H, KNEE] = [8000, 6000, 1800];

const styleId = (c: SampleContext, name: string) =>
  Object.values(c.model.display.styles).find((s) => s.name === name)?.id ?? '';

/** Stěny, podlaha na desce, střecha 35°, dvě vaznice na sloupcích. */
function house(c: SampleContext) {
  const outer = rect(c, 'Obvodová zateplená 465', W, H);
  c.run('wall.setHeight', {
    wallIds: outer,
    height: { baseOffset: 0, top: { kind: 'height', value: KNEE } },
  });
  c.line(vec(5000, 0), vec(5000, H), { typeId: c.type('Nosná zeď 330'), referenceLine: 'axis' });
  c.line(vec(0, 3400), vec(5000, 3400), { typeId: c.type('Příčka 100'), referenceLine: 'axis' });
  const area = { a: vec(0, 0), b: vec(W, H) };
  c.run('slab.create', { storeyId: c.storeyId, typeId: c.slabType('Podlaha anhydrit 150'), rect: area });
  c.run('slab.create', {
    storeyId: c.storeyId,
    typeId: c.slabType('ŽB strop 250'),
    rect: area,
    topOffset: -150,
  });
  const typeId = Object.values(c.model.roofTypes).find((t) => t.mark === 'R1')?.id;
  const [roofId] = c.run('roof.create', {
    storeyId: c.storeyId,
    typeId,
    rect: area,
    shape: 'gable',
    slope: 35,
    overhang: 500,
    refOffset: KNEE,
  });
  const wallIds = Object.values(c.model.elements).flatMap((e) => (e.category === 'wall' ? [e.id] : []));
  c.run('wall.attachRoof', { wallIds, roofId });
  frame(c);
}

/** Dvě vaznice (jedna na dřevěném, druhá na ocelovém sloupku), vzpěra a práh pod rovinou řezu. */
function frame(c: SampleContext) {
  const z = KNEE + 1700 * Math.tan((35 * Math.PI) / 180);
  const beam = (role: string, start: number[], end: number[], extra: Record<string, unknown> = {}) => {
    const at = ([x, y, h]: number[]) => ({ x, y, z: h });
    c.run('beam.create', { storeyId: c.storeyId, role, start: at(start), end: at(end), ...extra });
  };
  const far = H - 1700;
  beam('purlin', [0, 1700, z], [W, 1700, z], { vAlign: 'top' });
  beam('purlin', [0, far, z], [W, far, z], { vAlign: 'top' });
  beam('post', [2500, 1700, 0], [2500, 1700, z - 200]);
  beam('post', [2500, far, 0], [2500, far, z - 200], { typeId: 'beam-type-rhs-100-5' });
  beam('strut', [2500, 700, 50], [2500, 1650, 1000]);
  beam('beam', [800, 5400, 100], [4400, 5400, 100]);
}

export const DISPLAY_STRUCTURE_SCENE: Sample = {
  key: 'nz4-konstrukce',
  title: 'Nastavení zobrazení – stěny, desky, střechy a trámy (vrstvy, šrafy, jen jádro)',
  kind: 'scena',
  date: '2026-12-22',
  description:
    'Dům se zateplenými stěnami, podlahou na ŽB desce, střechou a vaznicemi na sloupcích (dřevěný a ocelový). Obsah → Pohledy: ' +
    '„Studie s vrstvami“ má styl odvozený ze Studie se zapnutou hranicí vrstev a šrafou stěn. Obsah → Projekt → Řezy: Řez A ' +
    'ukazuje celé skladby, „Řez A – jen jádro“ stejné místo jen s nosným jádrem. Zkus: Zobrazení ⋯ › ' +
    'Konstrukční zobrazení (platí pro pohled nebo řez aktivního okna, jde vrátit Zpět) a Průchozí materiál; ' +
    'Zobrazení ⋯ › Nastavení zobrazení… – skupiny Stěny, Desky, Střechy a Krov: Hranice vrstev, Výplň a šrafa ' +
    'materiálu, Skladba v řezu; první sloupce mění styl, poslední jen tento pohled.',
  build(c) {
    house(c);
    const projekt = styleId(c, 'Projekt');
    const [layered] = c.run('style.create', {
      name: 'Ukázka – Studie s vrstvami',
      fromStyleId: styleId(c, 'Studie'),
    });
    c.run('display.setItems', {
      styleId: layered,
      items: { 'wall.layers': { visible: true }, 'wall.hatch': { visible: true } },
    });
    c.run('view.setStyle', { viewId: c.viewId, styleId: projekt });
    const [study] = c.run('view.save', { viewId: c.viewId, name: 'Studie s vrstvami' });
    c.run('view.setStyle', { viewId: study, styleId: layered });
    const [a] = c.run('section.create', {
      start: vec(2500, -2000),
      end: vec(2500, H + 2000),
      scale: 50,
      styleId: projekt,
    });
    const [core] = c.run('section.duplicate', { sectionId: a, name: 'Řez A – jen jádro' });
    const scope = { options: { scope: 'core' } };
    c.run('display.setItems', {
      viewId: core,
      items: { 'wall.composition': scope, 'slab.composition': scope, 'roof.composition': scope },
    });
  },
};
