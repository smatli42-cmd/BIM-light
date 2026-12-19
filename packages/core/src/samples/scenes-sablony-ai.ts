// Testovací scéna PS5 – AI cesta k vlastnímu kusu nábytku (docs/navrh-p2b-sablony.md 6.2, 6.3): konferenční
// stolek s policí jako vzor jazyka šablon (dotaz itemTemplate.language › example) a stůl s deskou z výkresu –
// obrys desky přijde jako body výkresu (to, co most udělá z odkazu { "$sheet": … }) a šablona ho při uložení
// převrátí do os kusu. Jen příkazy, data vymyšlená.
import { vec } from '../geometry/index.ts';
import { COFFEE_TABLE } from '../item-template/example.ts';
import type { CustomTemplateDef } from '../item-template/index.ts';
import type { Sample } from './types.ts';

/** Oblouk 90° jako vyboulení hrany (tan 22,5°). */
const ARC = Math.tan(Math.PI / 8);

/**
 * Stůl s deskou 1600 × 800 ze „výkresu“: body ve skutečných mm výkresu (y nahoru, čelo dole) se zaoblenými
 * předními rohy R150 – tak je vrátí most z PDF. Uloží se jako body [x, y] kusu (čelo vpředu).
 */
export const SHEET_DESK_TABLE: CustomTemplateDef = {
  name: 'Stůl s deskou z výkresu',
  markPrefix: 'SV',
  function: 'furniture',
  mounts: ['free'],
  params: [
    { key: 'výška', label: 'Výška', unit: 'mm', default: 750, min: 700, max: 800 },
    { key: 'tloušťka', label: 'Tloušťka desky', unit: 'mm', default: 30, min: 18, max: 50 },
  ],
  roles: [
    { key: 'top', label: 'Deska' },
    { key: 'frame', label: 'Podnož' },
  ],
  parts: [
    {
      id: 'd',
      name: 'Deska',
      role: 'top',
      shape: {
        kind: 'extrusion',
        axis: 'z',
        fit: 'exact',
        contour: {
          points: [
            { x: 150, y: 0 },
            { x: 1450, y: 0 },
            { x: 1600, y: 150 },
            { x: 1600, y: 800 },
            { x: 0, y: 800 },
            { x: 0, y: 150 },
          ],
          bulges: [0, ARC, 0, 0, 0, ARC],
        } as never,
      },
      ...{ x: '0', y: '0', z: 'výška - tloušťka', dz: 'tloušťka' },
    },
    {
      id: 'n',
      name: 'Noha',
      role: 'frame',
      shape: { kind: 'box' },
      ...{ x: '100', y: '100', z: '0', dx: '60', dy: '60', dz: 'výška - tloušťka' },
      repeat: { count: '2', dx: '1600 - 260' },
      mirror: 'y',
    },
  ],
};

export const TEMPLATE_AI_SCENE: Sample = {
  key: 'sablony-ai',
  title: 'Vlastní kus nábytku přes AI (PS5) – stolek s policí z popisu a stůl s deskou z výkresu',
  kind: 'scena',
  date: '2026-12-19',
  description:
    'Co AI vytvoří podle popisu: vlevo konferenční stolek s policí (vzor jazyka šablon – míry, vztahy, ' +
    'kontrola „Police musí být pod deskou.“, nohy opakováním a zrcadlením), vpravo stůl, jehož deska má obrys ' +
    'převzatý z výkresu PDF (zaoblené přední rohy R150, oblouky zůstanou oblouky, čelo je vpředu). Zkus: klikni ' +
    'na stolek a vypni polici nebo změň výšku; u stolu změň tloušťku desky – obrys zůstane, deska zesílí; ve 3D ' +
    'zkontroluj zaoblené rohy u čela. Přes AI: „Udělej konferenční stolek 1200×600, deska 40, 4 nohy 50×50, ' +
    'police 150 nad podlahou“ – vznikne jedním krokem Zpět.',
  build(c) {
    c.run('wall.chain', {
      storeyId: c.storeyId,
      typeId: c.type('Zdivo 300'),
      points: [vec(0, 0), vec(4400, 0), vec(4400, 3000), vec(0, 3000)],
      closed: true,
    });
    const [coffee] = c.run('itemTemplate.create', { definition: COFFEE_TABLE });
    c.run('item.place', { template: coffee, storeyId: c.storeyId, point: vec(1300, 1200) });
    const [desk] = c.run('itemTemplate.create', { definition: SHEET_DESK_TABLE });
    c.run('item.place', { template: desk, storeyId: c.storeyId, point: vec(3100, 1400) });
  },
};
