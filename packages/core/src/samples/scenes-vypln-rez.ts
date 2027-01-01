// Výplň jen pro řezané části (zadání 2026-12-31): malý dům ve Studii – v řezu mají všechny konstrukce stejnou šedou,
// v půdorysu je šedá jen řezaná stěna a podlaha pod rovinou řezu zůstane bílá. Jen příkazy.
import { vec } from '../geometry/index.ts';
import { rect } from './scene-helpers.ts';
import type { Sample, SampleContext } from './types.ts';

const [W, D] = [8000, 6000];

/** Základy pod stěnami, podlaha, strop, sedlová střecha a vrcholová vaznice. */
function shell(c: SampleContext): void {
  const walls = rect(c, 'Zdivo 300', W, D);
  c.run('foundation.createUnderWalls', { storeyId: c.storeyId });
  const area = { a: vec(0, 0), b: vec(W, D) };
  c.run('slab.create', { storeyId: c.storeyId, typeId: c.slabType('Podlaha anhydrit 150'), rect: area });
  c.run('slab.create', {
    storeyId: c.storeyId,
    typeId: c.slabType('ŽB strop 250'),
    rect: area,
    topOffset: 3000,
  });
  const south = walls[0];
  if (south) c.run('window.place', { wallId: south, template: 'okno-1k', center: vec(2000, 0), sill: 900 });
  const [upper = c.storeyId] = c.run('storey.create', { name: '2.NP', elevation: 3000, height: 2600 });
  const typeId = Object.values(c.model.roofTypes).find((t) => t.mark === 'R1')?.id ?? '';
  c.run('roof.create', { storeyId: upper, typeId, rect: area, shape: 'gable', slope: 40, refOffset: 300 });
  c.run('beam.create', {
    storeyId: upper,
    role: 'purlin',
    start: { x: 300, y: D / 2, z: 2300 },
    end: { x: W - 300, y: D / 2, z: 2300 },
  });
}

export const CUT_FILL_SCENE: Sample = {
  key: 'vypln-rez',
  title: 'Studie: stejná šedá výplň všech řezaných konstrukcí',
  kind: 'scena',
  date: '2027-01-01',
  description:
    'Dům 8 × 6 m ve Studii. Zkus: 1) Obsah › Řezy › „Řez Studie“ – základy, stěny, podlaha, strop, schodiště, střecha ' +
    'i vaznice mají stejnou šedou (dřív jen stěny). 2) Půdorys 1.NP – šedá je jen řezaná stěna, podlaha pod ' +
    'rovinou řezu zůstala bílá. 3) „Řez Projekt“ – beze změny, šrafy materiálů. Šedou dává pravidlo ' +
    '„Řezané konstrukce šedě“ s podmínkou jen řezaná část.',
  build(c) {
    const styles = Object.values(c.model.display.styles);
    const style = (name: string) => styles.find((s) => s.name === name)?.id ?? '';
    shell(c);
    c.run('stair.createPreset', {
      ...{ storeyId: c.storeyId, shape: 'straight', origin: vec(5500, 700), direction: 90 },
      ...{ width: 1000, railings: 'none' },
    });
    c.run('view.setStyle', { viewId: c.viewId, styleId: style('Studie') });
    const line = { start: vec(6000, -1500), end: vec(6000, D + 1500) };
    c.run('section.create', { ...line, name: 'Řez Studie', styleId: style('Studie') });
    c.run('section.create', { ...line, name: 'Řez Projekt', styleId: style('Projekt') });
  },
};
