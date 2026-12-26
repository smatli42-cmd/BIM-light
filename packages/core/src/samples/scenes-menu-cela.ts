// Scéna k etapě 5 menu nábytku (docs/maketa-menu-nabytku.md): čela a jejich vzhled, úchytky, tyč, sokl a nožky.
// Skříň se zásuvkami různých výšek, komoda na viditelných nožkách a krátká kuchyňská linka na zkoušku změny celé sestavy.
import { vec } from '../geometry/index.ts';
import { cabinetAt } from './scenes-nabytek.ts';
import type { Sample, SampleContext } from './types.ts';

/** A1: zásuvky různých výšek, rámová dvířka s madlem, šatní tyč z jeklu, sokl ustoupený o 60. */
function wardrobe(c: SampleContext) {
  const [id] = cabinetAt(c, vec(1700, 4700), {
    ...{ width: 2400, height: 2200, depth: 600, plinth: 80 },
    ...{ mark: 'A1', name: 'Šatní skříň' },
  });
  if (!id) return;
  const run = (name: string, p: Record<string, unknown>) => c.run(name, { cabinetId: id, ...p });
  run('cabinet.splitSpace', { path: [], dir: 'cols', count: 3 });
  run('cabinet.setSpace', { path: [0], front: 'doors', shelves: 3 });
  run('cabinet.splitSpace', { path: [1], dir: 'rows' });
  run('cabinet.setSpaceSize', { path: [1, 1], size: 1000 });
  run('cabinet.setSpace', { path: [1, 1], front: 'drawers', drawers: 4 });
  run('cabinet.setSpace', { path: [1, 0], front: 'doors' });
  run('cabinet.setDrawerHeight', { path: [1, 1], drawer: 4, height: 140 });
  run('cabinet.setDrawerHeight', { path: [1, 1], drawer: 3, height: 200 });
  run('cabinet.setRails', { path: [2], rails: [{ kind: 'fixed', z: 1900, template: 'rhs-30x15' }] });
  run('cabinet.setFrontLook', {
    ...{ template: 'ramove-dub', handle: { template: 'handleBar', params: { length: 160 } } },
  });
  run('cabinet.setPlinth', { setback: 60 });
}

/** A2: komoda na šesti viditelných nožkách, hladká čela a knoflíky. */
function chest(c: SampleContext) {
  const [id] = cabinetAt(c, vec(4900, 4700), {
    ...{ width: 1600, height: 900, depth: 450, plinth: 0 },
    ...{ mark: 'A2', name: 'Komoda' },
  });
  if (!id) return;
  const run = (name: string, p: Record<string, unknown>) => c.run(name, { cabinetId: id, ...p });
  run('cabinet.splitSpace', { path: [], dir: 'cols', count: 2 });
  run('cabinet.setSpace', { path: [0], front: 'drawers', drawers: 3 });
  run('cabinet.setSpace', { path: [1], front: 'doors' });
  run('cabinet.setFrontLook', { handle: { template: 'handleKnob' } });
  run('cabinet.setUnderside', { kind: 'foot', height: 120, count: 6, front: 80, side: 60 });
}

export const MENU_FRONTS_SCENE: Sample = {
  key: 'menu-cela',
  title: 'Čela, úchytky, tyč, sokl a nohy obrázkem (přepínač nabytek-menu)',
  kind: 'scena',
  date: '2026-12-26',
  description:
    'Šatní skříň A1 (rámová čela, zásuvky různých výšek, tyč z jeklu, sokl ustoupený 60), komoda A2 na šesti nožkách ' +
    'a kuchyňská linka 2 400 mm. Zapni ?flags=nabytek-menu a dvojklikem otevři editor. Zkus: klik na zásuvky a ' +
    'Čela › výšky zásuvek; klik na dvířka, Vzhled čel › Prosklená a Použít na: Všechna čela; Úchytky › Kde na čele; ' +
    'klik na tyč a jiný profil; Sokl a nohy › Viditelné nožky; Nastavit › Kóty a výkres › Výkres na list. ' +
    'V editoru linky: Vzhled čel pro celou sestavu nebo jen pro vybraný kus.',
  build(c) {
    c.run('wall.chain', {
      storeyId: c.storeyId,
      typeId: c.type('Zdivo 300'),
      points: [vec(0, 0), vec(0, 5000), vec(6000, 5000), vec(6000, 0)],
      closed: true,
    });
    wardrobe(c);
    chest(c);
    c.run('assembly.createRow', {
      ...{ kind: 'kitchen', storeyId: c.storeyId, point: vec(3000, 1200), width: 2400 },
    });
  },
};
