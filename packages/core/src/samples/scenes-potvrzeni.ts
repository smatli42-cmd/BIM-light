// Testovací scény k rozhodnutím uživatele 2026-11-28 (body „Rozhodl Code (k potvrzení)“): vlastní odstíny
// elektro skupin a výškové kóty samostatně ve Studii i v Projektu (jako délkové kóty).
import { vec } from '../geometry/index.ts';
import { electroView } from './electro-sample.ts';
import { rect } from './scene-helpers.ts';
import { electroRoom, electroTable } from './scenes-elektro.ts';
import type { Sample, SampleContext } from './types.ts';

const styleId = (c: SampleContext, name: string) =>
  Object.values(c.model.display.styles).find((s) => s.name === name)?.id ?? '';

/** Místnost s podlahou, výšková a délková kóta v Řezu A, výškové kóty v půdorysu zvlášť pro Studii a Projekt. */
function levelScene(c: SampleContext) {
  rect(c, 'Zdivo 300', 6000, 4000);
  const floor = Object.values(c.model.slabTypes).find((t) => t.slabFunction === 'floor')?.id;
  const rectXY = { a: vec(0, 0), b: vec(6000, 4000) };
  c.run('slab.create', { storeyId: c.storeyId, typeId: floor, rect: rectXY, topOffset: 150 });
  const plan = { storeyId: c.storeyId, viewId: c.viewId };
  // Studie (výchozí styl pohledu): podlaha v rámečku.
  c.run('planLevelDim.create', { ...plan, point: vec(2000, 2000) });
  // Projekt: vlastní kóty – podlaha jinde a kóta terénu u nároží.
  c.run('view.setStyle', { viewId: c.viewId, styleId: styleId(c, 'Projekt') });
  c.run('planLevelDim.create', { ...plan, point: vec(4000, 2000) });
  c.run('planLevelDim.create', {
    ...plan,
    point: vec(-150, -150),
    textAt: vec(-1500, -1000),
    marker: 'circle',
    rt: -200,
    ut: -150,
  });
  const [sec] = c.run('section.create', { start: vec(3000, -2000), end: vec(3000, 6000) });
  c.run('levelDim.create', { sectionId: sec, ref: { kind: 'storey', storeyId: c.storeyId }, at: 2000 });
  const top = { kind: 'terrain', z: 3000 };
  c.run('sectionDim.create', {
    sectionId: sec,
    a: { kind: 'storey', storeyId: c.storeyId },
    b: top,
    offset: 500,
  });
}

export const CONFIRMED_SCENES: readonly Sample[] = [
  {
    key: 'vyskove-koty-styly',
    title: 'Výškové kóty samostatně ve Studii i v Projektu',
    kind: 'scena',
    date: '2026-11-28',
    description:
      'Rozhodnutí uživatele 2026-11-28: výšková kóta patří skupině anotací stylu, ve kterém vznikla – stejně ' +
      'jako délková kóta. Pohled je v Projektu: podlaha v rámečku vpravo a kóta terénu RT / UT u nároží. ' +
      'Zkus: přepni styl dole na Studii – zůstane jen kóta podlahy vlevo (vložená ve Studii); vlož novou ' +
      'výškovou kótu a přepni zpět na Projekt – tam nebude. ' +
      'V Řezu A (Obsah → Řezy) jsou výšková i délková kóta ve skupině Řezy a pohledy – vidět v obou stylech.',
    build: levelScene,
  },
  {
    key: 'elektro-barvy',
    title: 'Elektro – každá skupina vlastní barvou',
    kind: 'scena',
    date: '2026-11-28',
    description:
      'Rozhodnutí uživatele 2026-11-28: skupiny legendy mají každá svůj odstín – silnoproud červeně, ' +
      'osvětlení oranžově, data modře (dřív tyrkys jako zabezpečení), AV fialově, stínění zeleně, ' +
      'zabezpečení tyrkysově, řízení a signalizace vínově (dřív červeně jako silnoproud). Dole tabulka typů ' +
      'po skupinách legendy, v místnosti rámeček zásuvky + data + TV (každý slot svou barvou). Zkus: ' +
      'porovnat datovou zásuvku s hlásičem kouře a termostat se zásuvkou; vytisknout na bílý papír.',
    build(c) {
      electroView(c);
      electroRoom(c);
      electroTable(c);
    },
  },
];
