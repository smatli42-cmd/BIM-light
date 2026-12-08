// SP3 – šablona projektu (návrh šablon a pohledů 4): projekt s firemním nastavením (vlastní styl, podlaží,
// uložené pohledy ve složce) a jednou místností, kterou šablona nepřevezme. Uživatel ho uloží jako šablonu
// a založí z ní nový projekt. Jen příkazy.
import type { Sample } from './types.ts';

export const TEMPLATE_SCENE: Sample = {
  key: 'sablona',
  title: 'Šablona projektu – Kancelářský standard',
  kind: 'scena',
  date: '2026-12-08',
  description:
    'Projekt s firemním nastavením: vlastní styl „Kancelář 1:50“ (z Projektu, bez nábytku, v přepínači hned ' +
    'za Projektem), podlaží 1.NP a 2.NP, dva uložené pohledy ve složce „Půdorysy DPS“ a jedna místnost. Zkus: ' +
    'Soubor › Uložit jako šablonu… (zaškrtni Nastavit jako výchozí) – pak Soubor › Nový…: šablona je nahoře, ' +
    'náhled ukáže styly, podlaží a pohledy. Nový projekt má styl i pohledy, ale žádnou stěnu. Soubor › Šablony… ' +
    'šablonu přejmenuje, stáhne jako .bimtpl nebo nahraje ze souboru. Změna stylu a znovu Uložit jako šablonu › ' +
    'přepsat = verze 2.',
  build(c) {
    const room = [
      { x: 0, y: 0 },
      { x: 0, y: 5000 },
      { x: 7000, y: 5000 },
      { x: 7000, y: 0 },
    ];
    c.run('wall.chain', { storeyId: c.storeyId, typeId: c.type('Zdivo 300'), points: room, closed: true });
    const [upper] = c.run('storey.create', { name: '2.NP', elevation: 3000, height: 3000 });
    const [styleId, comboId] = c.run('style.create', { name: 'Kancelář 1:50', preset: 'project' });
    const d = c.model.display;
    const furniture = Object.values(d.layers).find((l) => l.name === 'Nábytek');
    if (comboId && furniture)
      c.run('layerCombination.setStates', {
        combinationId: comboId,
        states: { [furniture.id]: { visible: false } },
      });
    c.run('style.setOptions', { styleId, order: 2 });
    const views = [c.storeyId, upper].map(
      (storeyId, i) =>
        c.run('view.create', { storeyId, styleId, name: `Půdorys ${i + 1}.NP – DPS` })[0] as string,
    );
    c.run('view.setMany', { viewIds: views, folder: 'Půdorysy DPS', scale: 50 });
  },
};
