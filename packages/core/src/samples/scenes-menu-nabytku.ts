// Testovací scéna levého panelu nábytku (docs/maketa-menu-nabytku.md, etapa 1): šatní skříň se třemi poli stejná
// jako v maketě a jídelní stůl. Jen příkazy z registru, data vymyšlená.
import { vec } from '../geometry/index.ts';
import { cabinetAt } from './scenes-nabytek.ts';
import type { Sample, SampleContext } from './types.ts';

/** Skříň 2400 × 2200 × 600: vlevo dvířka a police, uprostřed otevřené pole, vpravo zásuvky a tyč nad nimi. */
function wardrobe(c: SampleContext) {
  const [id] = cabinetAt(c, vec(3000, 4700), {
    ...{ width: 2400, height: 2200, depth: 600, plinth: 80 },
    ...{ mark: 'A1', name: 'Šatní skříň' },
  });
  if (!id) return;
  const run = (name: string, p: Record<string, unknown>) => c.run(name, { cabinetId: id, ...p });
  run('cabinet.splitSpace', { path: [], dir: 'cols', count: 3 });
  run('cabinet.setSpace', { path: [0], front: 'doors', shelves: 3 });
  run('cabinet.splitSpace', { path: [2], dir: 'rows' });
  run('cabinet.setSpaceSize', { path: [2, 1], size: 700 });
  run('cabinet.setSpace', { path: [2, 1], front: 'drawers', drawers: 3 });
  run('cabinet.setSpace', { path: [2, 0], rail: true });
}

export const FURNITURE_MENU_SCENE: Sample = {
  key: 'menu-nabytku',
  title: 'Levý panel nábytku – Přidat a Nastavit s obrázky (přepínač nabytek-menu)',
  kind: 'scena',
  date: '2026-12-26',
  description:
    'Místnost se šatní skříní A1 (tři pole: police za dvířky, prázdné pole, zásuvky a šatní tyč) a stolem. ' +
    'Zapni ?flags=nabytek-menu a dvojklikem na skříň otevři editor. Zkus: Přidat › Vnitřek › Příčka a klik do ' +
    'prostředního pole; klik na příčku a Deska vlevo; Police v části šířky; Dvě tyče nad sebou; hledání „polštář“; ' +
    'u vybrané přihrádky záložka Nastavit a světlá šířka. Stůl má v panelu vlastní skupiny.',
  build(c) {
    c.run('wall.chain', {
      storeyId: c.storeyId,
      typeId: c.type('Zdivo 300'),
      points: [vec(0, 0), vec(6000, 0), vec(6000, 5000), vec(0, 5000)],
      closed: true,
    });
    wardrobe(c);
    c.run('cabinet.createTable', {
      ...{ storeyId: c.storeyId, point: vec(3000, 1500), name: 'Jídelní stůl' },
      ...{ width: 1800, depth: 900, height: 750, shape: 'rect', base: 'frame', template: 'rhs-40x40' },
    });
  },
};
