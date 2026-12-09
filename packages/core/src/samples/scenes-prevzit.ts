// SP4 – převzít nastavení (návrh šablon a pohledů 5): rozpracovaný projekt, který se v nastavení rozešel se
// šablonou – upravený styl Projekt, typ stěny s jinou značkou použitý na čtyřech stěnách a vlastní styl, který
// šablona nemá. Uživatel převezme nastavení ze šablony a svůj styl do šablony uloží. Jen příkazy.
import type { Sample } from './types.ts';

export const STANDARDS_SCENE: Sample = {
  key: 'prevzit',
  title: 'Převzít nastavení z projektu nebo šablony',
  kind: 'scena',
  date: '2026-12-09',
  description:
    'Projekt s místností ze stěn „Zdivo 300“ (značka změněná na Z9), se stylem Projekt s dvojnásobnou šrafou ' +
    'a s vlastním stylem „Pro statika“. Zkus: Soubor › Převzít nastavení… › zdroj „Ukázková – rodinný dům“. ' +
    'Dialog po částech ukáže, co je nové, co se liší a co je stejné; zaškrtni Styly a Typy stěn – styl Projekt ' +
    'se přepíše, typ „Zdivo 300“ ve výchozím režimu „jen nové“ zůstane. Přepni u Typů stěn režim na „přepsat“: ' +
    'řádek ohlásí ⚠ změní 4 prvky. Převzít = jeden krok Zpět. Opačně: Soubor › Uložit jako šablonu…, pak změň ' +
    'styl a Soubor › Uložit do šablony… uloží jen vybrané položky jako novou verzi šablony.',
  build(c) {
    const room = [
      { x: 0, y: 0 },
      { x: 0, y: 4000 },
      { x: 6000, y: 4000 },
      { x: 6000, y: 0 },
    ];
    const typeId = c.type('Zdivo 300');
    c.run('wall.chain', { storeyId: c.storeyId, typeId, points: room, closed: true });
    c.run('wallType.setMark', { typeId, mark: 'Z9' });
    c.run('storey.create', { name: '2.NP', elevation: 3000, height: 3000 });
    const project = Object.values(c.model.display.styles).find((s) => s.name === 'Projekt');
    if (project) c.run('style.setHatchScale', { styleId: project.id, hatchScale: 2 });
    c.run('style.create', { name: 'Pro statika', preset: 'project' });
  },
};
