// Testovací scéna ke 2D kresbě (úkol uživatele 2026-12-01, základ 22; docs/STAV-kresba-2d.md): místnost ze
// stěn a kolem ní všechny druhy 2D kresby – čáry s pery a typy čar, řetězová čára s obloukem, oblouk,
// kružnice, obdélník, šrafa s ostrůvkem; čáry připravené na Prodloužit / Oříznout; kresba v Řezu A.
import { vec } from '../geometry/index.ts';
import type { Sample, SampleContext } from './types.ts';

const box = (x0: number, y0: number, x1: number, y1: number) => ({
  points: [vec(x0, y0), vec(x1, y0), vec(x1, y1), vec(x0, y1)],
  bulges: [0, 0, 0, 0],
  closed: true,
});

export const DRAFTING_SCENE: Sample = {
  key: 'kresba-2d',
  title: '2D kresba – čáry, oblouky, šrafy',
  kind: 'scena',
  date: '2026-12-01',
  description:
    '2D kresba v paletě vlevo dole: Čára (Shift+L), Řetězová čára (Shift+P, po prvním kliku nabídka úsečka / ' +
    'oblouk, M přepíná; Obdélník Shift+B), Oblouk / Kružnice (Shift+A / Shift+K, metoda v info boxu) a Šrafa ' +
    '(Shift+H: mnohoúhelník, obdélník; šrafa a výplň v info boxu). Přichytává se ke koncům, středům, ' +
    'průsečíkům, středům oblouků a tečně. Výběrem klikni na čáru – v info boxu pero, typ čáry, zámek; čtverečky ' +
    'táhnou body. Prodloužit (Shift+E) dotáhne krátkou čáru vlevo ke stěně, Oříznout (Shift+T) odstřihne ' +
    'přesah křížících se čar. Stěna z čáry (V) jde vést i po 2D čáře. Otevři Řez A: kresba v řezu (terén ' +
    'a šrafa zeminy) je jen v něm, nástroje kreslí i tam.',
  build(c) {
    const t = { typeId: c.type('Zdivo 300') };
    const st = { storeyId: c.storeyId };
    c.run('wall.chain', {
      ...st,
      ...t,
      points: [vec(0, 0), vec(0, 4000), vec(6000, 4000), vec(6000, 0)],
      closed: true,
    });
    const draft = (shape: unknown, extra: Record<string, unknown> = {}) =>
      c.run('draft.create', { ...st, shape, ...extra });
    // Čáry: pera 1–4 a typy čar (osa čerchovaná, skryté hrany čárkovaně).
    draft({ kind: 'line', a: vec(-3000, 6000), b: vec(9000, 6000) }, { pen: 1, lineType: 'dash-dot' });
    draft({ kind: 'line', a: vec(-3000, 6600), b: vec(9000, 6600) }, { pen: 3, lineType: 'dashed' });
    draft({ kind: 'line', a: vec(-3000, 7200), b: vec(9000, 7200) }, { pen: 4 });
    // Krátká čára k prodloužení ke stěně a kříž čar k oříznutí.
    draft({ kind: 'line', a: vec(-3000, 2000), b: vec(-1500, 2000) });
    draft({ kind: 'line', a: vec(8000, -1000), b: vec(8000, 5000) });
    draft({ kind: 'line', a: vec(7000, 1000), b: vec(10500, 1000) });
    draft({ kind: 'line', a: vec(7000, 3000), b: vec(10500, 3000) });
    // Řetězová čára s obloukovým úsekem, oblouk, kružnice, obdélník.
    draft({
      kind: 'polyline',
      path: {
        points: [vec(-3000, -2000), vec(-1000, -2000), vec(1000, -2000), vec(1000, -3500)],
        bulges: [0, 1, 0],
        closed: false,
      },
    });
    draft({ kind: 'arc', center: vec(3000, -2500), radius: 1000, start: 0, end: Math.PI });
    draft({ kind: 'circle', center: vec(5500, -2500), radius: 700 }, { pen: 2 });
    draft({ kind: 'polyline', path: box(7000, -3500, 9500, -1500) });
    // Šrafa s ostrůvkem uvnitř místnosti (dlažba kolem sloupu).
    draft({
      kind: 'hatch',
      boundary: box(500, 500, 3500, 3000),
      holes: [box(1700, 1500, 2300, 2000)],
      hatchId: 'hatch.dilce',
      hatchPen: 1,
      fillColor: '#f2efe6',
      outline: true,
    });
    sectionDrafts(c);
  },
};

/** Řez A přes místnost: terén a šrafa zeminy kreslené v řezu (patří jen řezu). */
function sectionDrafts(c: SampleContext) {
  const [sec] = c.run('section.create', { start: vec(3000, -1500), end: vec(3000, 5500) });
  if (!sec) return;
  const sid = { sectionId: sec };
  c.run('draft.create', {
    ...sid,
    shape: {
      kind: 'polyline',
      path: { points: [vec(-2000, -150), vec(9000, -150)], bulges: [0], closed: false },
    },
    pen: 3,
  });
  c.run('draft.create', {
    ...sid,
    shape: {
      kind: 'hatch',
      boundary: box(-2000, -800, 9000, -150),
      holes: [],
      hatchId: 'hatch.teren',
      hatchPen: 1,
      fillColor: null,
      outline: false,
    },
  });
}
