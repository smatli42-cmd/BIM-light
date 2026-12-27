// Scény tvarů hran podhledu (návrh podhledů, etapa P4): obývací pokoj z makety s LED kaslíkem a záclonami a ostrůvek
// podle náčrtu uživatele (zaoblený čtverec, užší krček, LED pásek dokola) pod podhledem i pod holým stropem.
import { vec } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import { flat, H, levels, sectionAt } from './scenes-podhledy.ts';
import type { Sample, SampleContext } from './types.ts';

/** Stěna obývacího pokoje s okny. */
export const southWall = (c: SampleContext): Id =>
  Object.values(c.model.elements).find(
    (e) => e.category === 'wall' && Math.max(e.path.start.y, e.path.end.y) < 1,
  )?.id ?? '';

export const CEILING_EDGES: Sample = {
  key: 'podhledy-hrany',
  title: 'Podhledy: LED a záclonový kaslík',
  description:
    'Obývací pokoj z makety: LED kaslík na pásu po obvodu a kolem ostrůvku (21,30 m pásku), u oken záclonový kaslík ' +
    '7,20 m, nad linkou rovné čelo. Vyber podhled za čárkovanou hranu, klikni na hranu a zvol jiný tvar; ' +
    'řez A ukazuje kaslíky, krček i pásek.',
  kind: 'scena',
  date: '2026-12-27',
  build(c) {
    const { ceilingId, band, island } = levels(c);
    c.run('ceiling.setWallEdge', { ceilingId, wallId: southWall(c), edge: 'curtain' });
    for (const a of [band, island]) c.run('ceiling.setEdge', { ceilingId, a, b: 'base', edge: 'led' });
    sectionAt(c, 1350);
  },
};

export const CEILING_SHEET: Sample = {
  key: 'podhledy-vykres',
  title: 'Podhledy: výkres na list',
  description:
    'Obývací pokoj s úrovněmi, LED kaslíkem a záclonami. V pohledu na strop klikni vpravo nahoře na „Výkres na list“: vznikne ' +
    'list A3 s půdorysem 1 : 50, řezem, detaily obou kaslíků 1 : 10, legendou a výpisem. Pak změň podhled (třeba posuň ' +
    'ostrůvek) a vrať se na list, kóty i výpis jsou nové.',
  kind: 'scena',
  date: '2026-12-27',
  build(c) {
    const { ceilingId, band, island } = levels(c);
    for (const a of [band, island]) c.run('ceiling.setEdge', { ceilingId, a, b: 'base', edge: 'led' });
    c.run('ceiling.setWallEdge', { ceilingId, wallId: southWall(c), edge: 'curtain' });
  },
};

export const CEILING_ISLAND: Sample = {
  key: 'podhledy-ostruvek',
  title: 'Podhledy: ostrůvek s LED',
  description:
    'Vpravo nahoře ostrůvek s LED podle náčrtu: těleso 2 000 × 2 000 × 100, nad ním mezera 100 a krček zapuštěný o ' +
    '100, pásek leží na tělese. Vyber ho za hranu a v části Míry ostrůvku změň kterékoli ze šesti čísel; řez B jím ' +
    'vede. Dva menší čtverce 1 200 se zaoblenými rohy mají nízký lem: vlevo pod podhledem (řez A), vpravo dole pod ' +
    'holým stropem. ' +
    'Tvar z místnosti ukáže Obsah › 3D › „Ostrůvky zespodu“.',
  kind: 'scena',
  date: '2026-12-27',
  build(c) {
    flat(c);
    const { storeyId } = c;
    const square = (x: number, y: number) => [
      vec(x - 600, y - 600),
      vec(x + 600, y - 600),
      vec(x + 600, y + 600),
      vec(x - 600, y + 600),
    ];
    // Podhled je v levé polovině pokoje, vpravo zůstal holý strop.
    const half = [vec(0, 0), vec(3600, 0), vec(3600, H), vec(0, H)];
    const [ceilingId = ''] = c.run('ceiling.create', { storeyId, points: half, clearHeight: 2650 });
    const [a = ''] = c.run('ceiling.addLevel', {
      ...{ ceilingId, kind: 'island', points: square(1800, 2500), radius: 250, clearHeight: 2350 },
    });
    c.run('ceiling.setEdge', { ceilingId, a, b: 'base', edge: 'led' });
    const [own = ''] = c.run('ceiling.create', {
      ...{ storeyId, points: square(5400, 900), radius: 250, clearHeight: 2350 },
    });
    c.run('ceiling.setEdge', { ceilingId: own, a: 'base', b: 'free', edge: 'led' });
    const [led] = Object.values(c.model.ceilingEdgeTypes);
    if (led) c.run('ceilingEdgeType.update', { edgeTypeId: led.id, width: 150 });
    sectionAt(c, 1800);
    sectionAt(c, 5400);
    c.run('ceiling.createIsland', { storeyId, center: vec(5400, 3400) });
    // Z místnosti vzhůru: oba ostrůvky, krčky i mezera nad přesahem desky.
    c.run('view3d.create', {
      name: 'Ostrůvky zespodu',
      camera: {
        ...{ projection: 'perspective', focalLength: 18, aspect: 1.5 },
        ...{ position: { x: 150, y: 250, z: 1250 }, target: { x: 2900, y: 2500, z: 2150 } },
      },
    });
  },
};
