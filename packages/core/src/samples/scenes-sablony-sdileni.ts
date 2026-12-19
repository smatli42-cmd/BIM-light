// Testovací scéna PS8 – sdílení šablon předmětů (docs/navrh-p2b-sablony.md 9): dvě vlastní šablony v projektu,
// z nichž jde jedna (trubkový stolek) i s parametrickým profilem trubky. Export a import zkouší uživatel
// tlačítky v panelu Předmět, přenos schránkou Ctrl+C / Ctrl+V do jiné karty. Jen příkazy, data vymyšlená.
import { vec } from '../geometry/index.ts';
import { COFFEE_TABLE } from '../item-template/example.ts';
import { tubeTable } from './item-template-shapes.ts';
import type { Sample } from './types.ts';

export const TEMPLATE_SHARE_SCENE: Sample = {
  key: 'sablony-sdileni',
  title: 'Sdílení šablon předmětů (PS8) – export, import a schránka mezi projekty',
  kind: 'scena',
  date: '2026-12-19',
  description:
    'Dvě vlastní šablony: konferenční stolek s policí a trubkový stolek s profilem trubky Ø25. Zkus: nástroj ' +
    'Předmět › vyber „Konferenční stolek s policí (vlastní)“ › Exportovat šablonu… uloží .json; otevři nový ' +
    'projekt a Importovat šablonu… ji načte (podruhé se použije stávající, jiný obsah se stejným jménem dostane ' +
    '„(2)“). Nebo vyber trubkový stolek, Ctrl+C a v jiné kartě Ctrl+V – přijde šablona i profil. Soubor upravený ' +
    'v textovém editoru, třeba „eval(…)“ ve vzorci, skončí českou chybou a nic nezaloží.',
  build(c) {
    c.run('wall.chain', {
      storeyId: c.storeyId,
      typeId: c.type('Zdivo 300'),
      points: [vec(0, 0), vec(4000, 0), vec(4000, 2600), vec(0, 2600)],
      closed: true,
    });
    const [coffee] = c.run('itemTemplate.create', { definition: COFFEE_TABLE });
    c.run('item.place', { template: coffee, storeyId: c.storeyId, point: vec(1300, 1100) });
    const [tube] = c.run('profile.create', { template: 'tube-25' });
    const [tubeTpl] = c.run('itemTemplate.create', { definition: tubeTable(String(tube)) });
    c.run('item.place', { template: tubeTpl, storeyId: c.storeyId, point: vec(3000, 1100) });
  },
};
