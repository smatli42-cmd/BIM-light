// Testovací scéna – nastavení kót ve stylu (pokyn uživatele 2026-11-30): pracovní okno ve stylu Projekt
// s kótami podle ČSN (šikmá čárka, mm), uložený pohled ve stylu „Projekt – šipky, m“ (plná šipka, číslo
// tučně v metrech) a řez s kótami podle svého stylu. Jen příkazy.
import { vec } from '../geometry/index.ts';
import type { Sample, SampleContext } from './types.ts';
import { rect } from './scene-helpers.ts';

const style = (c: SampleContext, name: string) =>
  Object.values(c.model.display.styles).find((s) => s.name === name)?.id ?? '';

export const DIMENSION_SETTINGS_SCENE: Sample = {
  key: 'nastaveni-kot',
  title: 'Nastavení kót – zakončení, pera, číslo, jednotky ve stylu',
  kind: 'scena',
  date: '2026-11-30',
  description:
    'Dům 10 × 7 m s kótami celých stěn. Pracovní okno ve stylu Projekt má kóty podle ČSN (šikmá čárka ' +
    '2 mm, číslo 2,5 mm 1 mm nad čarou, mm). Pohled „Kóty – šipky, m“ (seznam pohledů) má styl s plnými šipkami ' +
    'a tučným číslem v metrech; Řez K kótuje výšky. Zkus: Nastavení ▸ Nastavení kót… (nebo panel Vrstvy, ' +
    'nebo vyber kótu ▸ Nastavení kót…) – změň zakončení na tečku, výšku čísla na 3,5, přesah kótovací čáry ' +
    'na 2 mm nebo jednotky na cm; výkres se hned překreslí a Ctrl+Z změnu vrátí. Výchozí (ČSN) vrátí normu, ' +
    'Uložit jako styl… založí nový styl.',
  build(c) {
    const project = style(c, 'Projekt');
    c.run('view.setStyle', { viewId: c.viewId, styleId: project });
    const ids = rect(c, 'Obvodová zateplená 465', 10000, 7000);
    for (const wallId of ids) c.run('dimension.wholeWall', { wallId, viewId: c.viewId });
    const [arrows] = c.run('style.create', {
      name: 'Projekt – šipky, m',
      fromStyleId: project,
      items: {
        'dimension.marker': { options: { shape: 'arrow', size: 2.5 } },
        'dimension.text': { options: { bold: true, unit: 'm', decimals: 2, trailingZeros: true } },
      },
    });
    c.run('view.create', { storeyId: c.storeyId, styleId: arrows, name: 'Kóty – šipky, m' });
    const [cut] = c.run('section.create', {
      name: 'Řez K',
      start: vec(5000, -3000),
      end: vec(5000, 10000),
      direction: 'right',
      styleId: project,
    });
    const wall = ids[0];
    if (cut && wall) {
      c.run('sectionDim.create', {
        sectionId: cut,
        a: { kind: 'storey', storeyId: c.storeyId },
        b: { kind: 'edge', elementId: wall, edge: 'top' },
        offset: -1200,
      });
    }
  },
};
