// Testovací scéna – písmo výkresu a písmo čísla kót (pokyn uživatele 2026-11-30: „písmo, co mám ve
// Windows“): pracovní okno ve stylu Projekt (ISOCPEUR), pohled „Písmo – Arial Narrow“ se stylem, který má
// písmo výkresu Arial Narrow a čísla kót Times New Roman tučně. Jen příkazy.
import type { Sample, SampleContext } from './types.ts';
import { rect } from './scene-helpers.ts';

const style = (c: SampleContext, name: string) =>
  Object.values(c.model.display.styles).find((s) => s.name === name)?.id ?? '';

export const DIMENSION_FONT_SCENE: Sample = {
  key: 'pismo-kot',
  title: 'Písmo výkresu a písmo čísla kót ve stylu',
  kind: 'scena',
  date: '2026-11-30',
  description:
    'Dům 10 × 7 m s kótami celých stěn a místnostmi. Pracovní okno má výchozí písmo ISOCPEUR (bez něj osifont). ' +
    'Pohled „Písmo – Arial Narrow“ (seznam pohledů) má styl s písmem výkresu Arial Narrow a čísly kót ' +
    'Times New Roman tučně. Zkus: Nastavení ▸ Nastavení kót… → Písmo textů výkresu nebo Písmo čísla – klikni ' +
    'do pole, Písma z Windows… (Chrome / Edge se zeptá na povolení) a vyber písmo z náhledu, nebo napiš jméno ' +
    'a Enter. Číslo zůstane 1 mm nad čarou a výška číslic 2,5 mm pro každé písmo.',
  build(c) {
    const project = style(c, 'Projekt');
    c.run('view.setStyle', { viewId: c.viewId, styleId: project });
    const ids = rect(c, 'Obvodová zateplená 465', 10000, 7000);
    for (const wallId of ids) c.run('dimension.wholeWall', { wallId, viewId: c.viewId });
    c.run('room.create', { storeyId: c.storeyId, point: { x: 5000, y: 3500 }, name: 'Obývací pokoj' });
    const [narrow] = c.run('style.create', {
      name: 'Projekt – Arial Narrow',
      fromStyleId: project,
      items: {
        'text.drawing': { options: { font: 'Arial Narrow' } },
        'dimension.text': { options: { font: 'Times New Roman', bold: true } },
      },
    });
    if (!narrow) return;
    c.run('view.create', { storeyId: c.storeyId, styleId: narrow, name: 'Písmo – Arial Narrow' });
  },
};
