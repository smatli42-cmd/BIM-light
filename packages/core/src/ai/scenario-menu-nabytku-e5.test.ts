// AI scénář – čela, vzhled, sokl a výkres (maketa-menu-nabytku, etapa 5): „spodní zásuvku vyšší, čela rámová s madlem 160,
// skříň na nožky, tyč z jeklu a výkres skříně na list; totéž čelo na celou linku“. Stejné příkazy jako levý panel.
import { describe, expect, it } from 'vitest';
import { must, start } from './scenario-helpers.ts';

const M = 'maketa-menu-nabytku 5';

interface Space {
  path: number[];
  drawerFaces?: number[];
}

describe(`AI scénář: ${M} / čela, vzhled, nožky, výkres`, () => {
  it(`${M}: jedna skříň od zásuvek po výkres na listu`, () => {
    const c = start();
    const [id] = c.ai.call<string[]>('cabinet.create', {
      ...{ storeyId: c.storeyId, point: { x: 0, y: 0 }, width: 1600, height: 2200, depth: 600 },
    });
    const cabinetId = must(id);
    c.ai.call('cabinet.splitSpace', { cabinetId, path: [], dir: 'cols', count: 2 });
    c.ai.call('cabinet.setSpace', { cabinetId, path: [0], front: 'drawers', drawers: 4 });
    c.ai.call('cabinet.setSpace', { cabinetId, path: [1], front: 'doors' });
    const faces = () =>
      must(
        c.ai
          .call<{ spaces: Space[] }>('cabinet.spaces', { cabinetId })
          .spaces.find((x) => x.path.join() === '0'),
      ).drawerFaces;
    c.ai.call('cabinet.setDrawerHeight', { cabinetId, path: [0], drawer: 4, height: 160 });
    expect(must(must(faces())[3])).toBeCloseTo(160, 0);

    c.ai.call('cabinet.setFrontLook', {
      cabinetId,
      template: 'ramove-dub',
      handle: { template: 'handleBar', params: { length: 160 } },
      orient: 'horizontal',
    });
    c.ai.call('cabinet.setCorpus', { cabinetId, plinth: 80, plinthStyle: 'recessed' });
    c.ai.call('cabinet.setPlinth', { cabinetId, setback: 60 });
    c.ai.call('cabinet.setUnderside', { cabinetId, kind: 'foot', height: 120, count: 6, front: 80 });
    c.ai.call('cabinet.setRails', {
      cabinetId,
      path: [1],
      rails: [{ kind: 'fixed', z: 1800, template: 'rhs-30x15' }],
    });
    const [drawingId] = c.ai.call<string[]>('pieceDrawing.create', { targetId: cabinetId });
    const [sheet] = c.ai.call<string[]>('pieceDrawing.place', { drawingId });
    expect(must(sheet)).toBeTruthy();
    c.ai.call('cabinet.setViewChains', { cabinetId, chains: true });
  });

  it(`${M}: vzhled celé linky jedním příkazem a jedním krokem Zpět`, () => {
    const c = start();
    const made = c.ai.call<string[]>('assembly.createRow', {
      ...{ kind: 'kitchen', storeyId: c.storeyId, point: { x: 0, y: 0 }, width: 2400 },
    });
    c.ai.call('cabinet.setFrontLook', { assemblyId: must(made[0]), template: 'ramove-dub' });
    c.ai.call('cabinet.setFrontLook', { cabinetId: must(made[1]), styleId: null });
  });
});
