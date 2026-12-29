// Testovací scény – řezy dál (STAV Další krok 1, 2026-12-07): výškové kóty terénu v řezu z kót terénu
// u nároží, tlačítko Plné praporky ve stylu a Řez A / Řez B jako rovina řezu ve 3D okně. Jen příkazy.
import { vec } from '../geometry/index.ts';
import { modelEnvelope } from '../section/elevations.ts';
import { rect } from './scene-helpers.ts';
import type { Sample, SampleContext } from './types.ts';

const projekt = (c: SampleContext) =>
  Object.values(c.model.display.styles).find((s) => s.name === 'Projekt')?.id ?? '';

/** Dům 10 × 7 m s okny, příčkou a stropem; vrátí obálku (vnější líce). */
function house(c: SampleContext) {
  c.run('view.setStyle', { viewId: c.viewId, styleId: projekt(c) });
  const [top, , , bottom] = rect(c, 'Obvodová zateplená 465', 10000, 7000);
  c.line(vec(6000, 0), vec(6000, 7000), { typeId: c.type('Příčka 125'), referenceLine: 'axis' });
  c.run('opening.create', { wallId: bottom, offset: 1500, width: 1500, height: 1500, sill: 900 });
  c.run('opening.create', { wallId: top, offset: 3000, width: 1200, height: 1500, sill: 900 });
  const env = modelEnvelope(c.model);
  return env ?? { min: vec(0, 0), max: vec(10000, 7000) };
}

/** Kóty terénu RT / UT u všech čtyř nároží – terén klesá k jihu a k východu (vymyšlené hodnoty). */
function terrainMarks(
  c: SampleContext,
  env: { min: { x: number; y: number }; max: { x: number; y: number } },
) {
  const corners: [number, number, number, number][] = [
    [env.min.x, env.min.y, -350, -150],
    [env.max.x, env.min.y, -500, -300],
    [env.min.x, env.max.y, -200, -150],
    [env.max.x, env.max.y, -300, -200],
  ];
  for (const [x, y, rt, ut] of corners) {
    const out = { x: x < 5000 ? -1500 : 1500, y: y < 3500 ? -900 : 900 };
    c.run('planLevelDim.create', {
      storeyId: c.storeyId,
      viewId: c.viewId,
      point: vec(x, y),
      textAt: vec(x + out.x, y + out.y),
      marker: 'circle',
      rt,
      ut,
    });
  }
}

export const SECTION_TERRAIN_SCENE: Sample = {
  key: 'rezy-praporky',
  title: 'Řez – kóty terénu z půdorysu a plné praporky',
  kind: 'scena',
  date: '2026-12-07',
  description:
    'Dům 10 × 7 m, u nároží kóty terénu RT / UT (kroužek). Otevři Řez A (Obsah ▸ Řezy): u rohů jsou praporky ' +
    'terénu – UT nad čarou, RT pod ní, plné (ČSN 01 3420), parapety a nadpraží oken. Zkus: v Nastavení ' +
    'stylu › Výškové kóty volbu Vždy plný trojúhelník (všechny praporky plné jako Ardit), změň RT / UT kóty v půdorysu ' +
    '(info box kóty) – řez se přepočítá; smaž kótu terénu – praporky v řezu zmizí s ní (Ctrl+Z vrátí); otevři ' +
    'Řez B a v info boxu dej Okótovat › Terén u domu a Popsat najednou › Okótovat parapety a nadpraží; v Nastavení stylu (popisky terénu) přejmenuj UT.',
  build(c) {
    const env = house(c);
    terrainMarks(c, env);
    const [a] = c.run('section.create', {
      start: vec(-3000, 3500),
      end: vec(13000, 3500),
      direction: 'left',
      styleId: projekt(c),
    });
    c.run('section.create', { start: vec(3000, -3000), end: vec(3000, 10000), styleId: projekt(c) });
    if (a) c.run('levelDim.terrain', { sectionId: a });
    if (a) c.run('levelDim.openings', { sectionId: a });
  },
};

export const SECTION_3D_SCENE: Sample = {
  key: 'rez-3d',
  title: 'Řez A / Řez B jako řez ve 3D okně',
  kind: 'scena',
  date: '2026-12-07',
  description:
    'Otevři s &3d. Dům 10 × 7 m s příčkou a okny, Řez A podélně a Řez B příčně. 3D pohled je oříznutý rovinou ' +
    'Řezu A (v liště 3D okna Řez ▸ Řez A). Zkus: v rozbalovači vedle tlačítka Řez vyber Řez B – rovina se ' +
    'přesune na čáru řezu B a kamera se natočí kolmo na řez; táhni úchyt roviny – volba přejde na ruční ' +
    '(Svislý); posuň čáru řezu v půdorysu a vyber řez znovu; Řez vypne ořez.',
  build(c) {
    house(c);
    const [a] = c.run('section.create', {
      start: vec(-3000, 3500),
      end: vec(13000, 3500),
      direction: 'left',
      styleId: projekt(c),
    });
    c.run('section.create', { start: vec(3000, -3000), end: vec(3000, 10000), styleId: projekt(c) });
    const view3d = Object.keys(c.model.views3d)[0];
    if (view3d && a) c.run('view3d.cutBySection', { viewId: view3d, sectionId: a });
  },
};
