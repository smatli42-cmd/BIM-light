// Testovací scéna výkresu interiéru I1 (docs/navrh-vykres-interieru.md, docs/STAV-interier.md): vymyšlená šatna
// se šatní skříní S1 a vlastním pohledem ve stylu Nábytek – výškové kóty k hranám dílců, kóta tloušťky boku,
// text a popiska dílce. Jen příkazy z registru, data vymyšlená.
import { boardTargets } from '../cabinet/board-refs.ts';
import { FURNITURE_DISPLAY } from '../cabinet/furniture-display.ts';
import { vec } from '../geometry/index.ts';
import { cabinetAt } from './scenes-nabytek.ts';
import type { Sample, SampleContext } from './types.ts';

/** Šatna 2400 × 2000 se zdmi do výšky 2700. */
function closetRoom(c: SampleContext) {
  c.run('wall.chain', {
    storeyId: c.storeyId,
    typeId: c.type('Obvodová zateplená 465'),
    points: [vec(0, 0), vec(2400, 0), vec(2400, 2000), vec(0, 2000)],
    closed: true,
    height: { baseStoreyId: c.storeyId, baseOffset: 0, top: { kind: 'height', value: 2700 } },
  });
}

/** Výškové kóty k horní hraně skříně a soklu, kóta tloušťky levého boku. */
function boardDims(c: SampleContext, sectionId: string, cabinetId: string) {
  const s = c.model.sections[sectionId];
  if (!s) return;
  const t = boardTargets(c.model, s);
  const tops = t.filter((x) => x.edge === 'top').sort((a, b) => b.at - a.at);
  const top = tops[0];
  const lowest = tops[tops.length - 1];
  for (const x of [top, lowest]) {
    if (!x) continue;
    const ref = { kind: 'board', cabinetId, boardId: x.boardId, edge: 'top' };
    c.run('levelDim.create', { sectionId, ref, at: x.to + 300 });
  }
  const side = t.filter((x) => x.edge === 'left').sort((a, b) => a.at - b.at)[0];
  if (!side) return;
  const ref = (s: 'left' | 'right') => ({
    kind: 'side',
    elementId: cabinetId,
    boardId: side.boardId,
    side: s,
  });
  c.run('sectionDim.create', { sectionId, a: ref('left'), b: ref('right'), offset: (top?.at ?? 2200) + 250 });
  // Řetězy po osách vodorovných dílců (bez tloušťky lamina, pokyn uživatele 2026-12-12) vpravo od skříně:
  // spodní část, mezera, horní část – horní řetěz zarovnaný na přímku spodního (alignWith, kóty 3).
  const axes = t.filter((x) => x.edge === 'mid' && x.to - x.from > 1000).sort((a, b) => a.at - b.at);
  const refs = axes.map((x) => ({ kind: 'board', cabinetId, boardId: x.boardId, edge: 'axis' }));
  const right = Math.max(...axes.map((x) => x.to));
  const half = Math.ceil(refs.length / 2);
  const [a0, a1, ...rest] = refs.slice(0, half);
  const [b0, b1, ...more] = refs.slice(half);
  if (!a0 || !a1) return;
  const [low] = c.run('sectionDim.create', { sectionId, a: a0, b: a1, chain: rest, offset: right + 400 });
  if (b0 && b1) c.run('sectionDim.create', { sectionId, a: b0, b: b1, chain: more, alignWith: low });
}

/** Kóta v půdorysu: osa levého boku – osa pravého boku a celková šířka (běžná kóta, dílce skříně). */
function planDims(c: SampleContext, cabinetId: string) {
  const sides = (c.model.cabinets?.[cabinetId]?.boards ?? [])
    .filter((b) => b.orientation === 'side')
    .sort((a, b) => a.x - b.x);
  const [l, r] = [sides[0], sides[sides.length - 1]];
  if (!l || !r) return;
  const ref = (id: string, edge: number) => ({ outline: 'cabinet', ownerId: cabinetId, boardId: id, edge });
  c.run('dimension.create', {
    viewId: c.viewId,
    kind: 'linear',
    refs: [ref(l.id, 5), ref(r.id, 5)],
    offset: 400,
  });
  c.run('dimension.create', {
    viewId: c.viewId,
    kind: 'linear',
    refs: [ref(l.id, 3), ref(r.id, 1)],
    offset: -650,
  });
}

export const INTERIER_SCENE: Sample = {
  key: 'interier',
  title: 'Výkres interiéru I1 – kóty k dílcům, text a popiska v pohledu, sada Nábytek',
  kind: 'scena',
  date: '2026-12-12',
  description:
    'Šatna se šatní skříní S1 (1800 × 2200 × 600, čtyři police), v půdorysu běžné kóty k osám a lícům boků, ' +
    'a pohled „Šatna – pohled S1“ ve stylu Nábytek s řetězem po osách polic ' +
    '(1 : 25, kóty skříní po dílcích, skryté hrany čárkovaně). V pohledu výškové kóty k horní hraně skříně ' +
    'a soklu, kóta tloušťky boku, text a popiska dílce. Zkus (?flags=interier): otevři pohled, kótuj – kóta se ' +
    'chytí hran dílců; nástroje Text a Popiska (popiska u dílce předvyplní jeho název); Nastavení zobrazení › ' +
    'Kóty › barva a typ čáry kót; Skryté hrany nábytku a Řez nábytkem tlustou čarou v položkách stylu; změň ' +
    'výšku skříně – kóty se posunou.',
  build(c) {
    closetRoom(c);
    const [cab] = cabinetAt(c, vec(1200, 300), {
      width: 1800,
      height: 2200,
      depth: 600,
      plinth: 80,
      shelves: 4,
      doors: 2,
      mark: 'S1',
      name: 'Šatní skříň',
    });
    const [sec] = c.run('section.create', {
      start: vec(2600, 1500),
      end: vec(-200, 1500),
      direction: 'left',
      kind: 'elevation',
      name: 'Šatna – pohled S1',
      styleId: FURNITURE_DISPLAY.style,
    });
    if (!cab || !sec) return;
    boardDims(c, sec, cab);
    planDims(c, cab);
    c.run('draft.create', {
      sectionId: sec,
      shape: { kind: 'text', at: vec(300, 2650), text: 'ŠATNA – POHLED S1', height: 3.5 },
    });
    c.run('draft.create', {
      sectionId: sec,
      shape: {
        kind: 'label',
        tip: vec(1600, 1200),
        elbow: vec(2300, 1700),
        text: 'dvířka LTD dub',
        height: 2.5,
      },
    });
  },
};
