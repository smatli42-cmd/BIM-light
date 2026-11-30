// Testovací scéna – kótování oken a dveří podle ČSN 01 3420 (pokyn uživatele 2026-11-30): šířka nad
// čarou, výška (parapet) pod ní, nejužší místo u polodrážky, řetěz stěny, kóta po oblouku a
// výškové kóty parapetu a nadpraží v pohledu i řezu. Jen příkazy.
import { vec } from '../geometry/index.ts';
import type { Sample, SampleContext } from './types.ts';
import { rect } from './scene-helpers.ts';

const style = (c: SampleContext, name: string) =>
  Object.values(c.model.display.styles).find((s) => s.name === name)?.id ?? '';

/** Stěna obdélníku, jejíž střed je nejblíž bodu. */
function wallNear(c: SampleContext, ids: readonly string[], x: number, y: number): string {
  const d = (id: string) => {
    const w = c.model.elements[id];
    if (!w || w.category !== 'wall') return Infinity;
    return Math.hypot((w.path.start.x + w.path.end.x) / 2 - x, (w.path.start.y + w.path.end.y) / 2 - y);
  };
  return [...ids].sort((a, b) => d(a) - d(b))[0] as string;
}

export const OPENING_DIMS_SCENE: Sample = {
  key: 'koty-oken',
  title: 'Kótování oken a dveří podle ČSN 01 3420',
  kind: 'scena',
  date: '2026-11-30',
  description:
    'Dům 10 × 7 m ve stylu Projekt. Dole řetěz kót líc – okno – pilíř – … – líc (příkaz Okótovat otvory): nad ' +
    'kótovací čarou šířka, pod ní výška otvoru a v závorce parapet – „1 500 (900)“; levé okno je v polodrážce, kóta měří ' +
    'nejužší místo (světlost v ozubu). Vpravo dveře (v kótě jen šířka), nahoře kóta celé stěny ' +
    '(výšku pod čarou má i ona), vlevo oblouková stěna s oknem okótovaným po oblouku. Pohled Jih a Řez O mají ' +
    'výškové kóty parapetu a nadpraží. Zkus: posuň okno nebo změň parapet – kóty i praporky v pohledu se ' +
    'přepočítají a jdou s oknem; přepni styl na Studii (výška bez závorky, bez výškových kót otvorů), ' +
    'posuň číslo kóty – text pod čarou jde s ním.',
  build(c) {
    c.run('view.setStyle', { viewId: c.viewId, styleId: style(c, 'Projekt') });
    const ids = rect(c, 'Obvodová zateplená 465', 10000, 7000);
    const [, top, right, bottom] = [
      [0, 3500],
      [5000, 7000],
      [10000, 3500],
      [5000, 0],
    ].map(([x, y]) => wallNear(c, ids, x as number, y as number)) as [string, string, string, string];
    const put = (wallId: string, template: string, x: number, y: number) =>
      c.run('window.place', { wallId, template, center: vec(x, y) });
    const [o1, t1] = put(bottom, 'okno-1k', 2000, 0);
    if (t1)
      c.run('windowType.update', {
        typeId: t1,
        placement: { ref: 'core', offset: 0 },
        reveals: { exterior: { kind: 'rebate', width: 60, depth: 80 } },
      });
    put(bottom, 'okno-2k', 5000, 0);
    put(bottom, 'okno-3d', 8000, 0);
    const [door] = put(right, 'dvere-1k', 10000, 2000);
    put(top, 'okno-2k', 3000, 7000);
    put(top, 'okno-francouzske', 7000, 7000);
    c.run('dimension.openings', { wallId: bottom, viewId: c.viewId });
    c.run('dimension.openings', { openingIds: [door], viewId: c.viewId });
    c.run('dimension.wholeWall', { wallId: top, viewId: c.viewId });
    arcWall(c);
    const [south] = c.run('section.create', {
      name: 'Pohled Jih',
      kind: 'elevation',
      start: vec(-2000, -4000),
      end: vec(12000, -4000),
      direction: 'left',
      styleId: style(c, 'Projekt'),
    });
    if (south) c.run('levelDim.openings', { sectionId: south });
    const [cut] = c.run('section.create', {
      name: 'Řez O',
      start: vec(2000, -3000),
      end: vec(2000, 10000),
      direction: 'right',
      styleId: style(c, 'Projekt'),
    });
    if (cut && o1) c.run('levelDim.openings', { sectionId: cut, openingIds: [o1] });
  },
};

/** Oblouková stěna vlevo od domu s oknem okótovaným po oblouku. */
function arcWall(c: SampleContext) {
  const [arc] = c.run('wall.create', {
    storeyId: c.storeyId,
    typeId: c.type('Zdivo 300'),
    path: { kind: 'arc', start: vec(-3000, 0), end: vec(-3000, 7000), bulge: 0.5 },
  });
  const [o] = c.run('window.place', { wallId: arc, template: 'okno-1k', offset: 3000 });
  c.run('dimension.openings', { openingIds: [o], viewId: c.viewId });
}
