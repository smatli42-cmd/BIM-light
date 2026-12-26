// Testovací scéna menu nábytku, etapa 3 (docs/maketa-menu-nabytku.md 3.4–3.6): vstupní skříň s doplňky na bocích,
// příčce i zádech, výřezem a podpěrou, a kontejner na kolečkách s čalouněným sedákem. Jen příkazy z registru, data
// vymyšlená.
import { vec } from '../geometry/index.ts';
import { cabinetAt } from './scenes-nabytek.ts';
import type { Sample, SampleContext } from './types.ts';

/** Skříň a hledání jejího dílce; `run` doplní id skříně. */
function piece(c: SampleContext, id: string | undefined) {
  const cabinetId = id ?? '';
  const run = (name: string, p: Record<string, unknown>) => c.run(name, { cabinetId, ...p });
  const board = (key: string) => {
    const all = c.model.cabinets[cabinetId]?.boards ?? [];
    const hit = all.find((b) => b.gen === key || b.name === key);
    if (!hit) throw new Error(`Scéna menu desky: chybí dílec ${key} (${all.map((b) => b.name).join()})`);
    return hit.id;
  };
  return { run, board };
}

/** Vstupní skříň 1600 × 2100 × 450: vlevo otevřené pole s policí, vpravo dvířka. */
function entry(c: SampleContext) {
  const [id] = cabinetAt(c, vec(2200, 3700), {
    ...{ width: 1600, height: 2100, depth: 450, plinth: 80, mark: 'E1', name: 'Vstupní skříň' },
  });
  const { run, board } = piece(c, id);
  run('cabinet.splitSpace', { path: [], dir: 'cols', count: 2 });
  run('cabinet.setSpace', { path: [1], front: 'doors', shelves: 3 });
  run('cabinet.addInside', { kind: 'fixedShelf', point: { x: 400, z: 1700 } });
  run('cabinet.addInside', { kind: 'fixedShelf', point: { x: 400, z: 500 } });
  const shelves = (c.model.cabinets[id ?? '']?.boards ?? [])
    .filter((b) => b.role === 'shelfFixed')
    .sort((p, q) => p.z - q.z);
  const [low, high] = [shelves[0]?.id, shelves[1]?.id];
  const [left, right, divider] = [board('bok levý'), board('bok pravý'), board('příčka')];
  // Čalounění: záda otevřeného pole a sedací plocha dolní police.
  run('cabinet.addFitting', {
    ...{ kind: 'upholstery', host: low, side: 'top', thickness: 60 },
    part: { template: 'upholstery-squares' },
  });
  run('cabinet.addFitting', {
    ...{ kind: 'upholstery', host: divider, side: 'left', thickness: 40 },
    ...{ part: { template: 'upholstery-channels-v' }, inset: { top: 1100, bottom: 520 } },
  });
  // Doplňky na bok zvenku i na příčku.
  run('cabinet.addFitting', {
    ...{ kind: 'hook', host: left, side: 'left', count: 3, spacing: 120, x: 100, z: 1700 },
  });
  run('cabinet.addAccessory', {
    ...{ kind: 'mirror', host: right, side: 'right', width: 300, height: 1200, x: 75, z: 700 },
  });
  run('cabinet.addAccessory', {
    kind: 'shelf',
    host: left,
    side: 'left',
    depth: 200,
    width: 300,
    x: 75,
    z: 900,
  });
  run('cabinet.addFitting', {
    ...{ kind: 'hangerRail', host: divider, side: 'left', length: 300, x: 80, z: 1550 },
  });
  // Výřez pro kabel v horní polici a podpěra pod ní.
  run('cutout.add', { boardId: high, shape: 'circle', x: 120, y: 380, width: 60 });
  const b = c.model.cabinets[id ?? '']?.boards.find((x) => x.id === high);
  if (b)
    run('cabinet.addBoard', {
      ...{ role: 'carcass', name: 'podpěra', orientation: 'side', triangle: 'top-right' },
      ...{
        x: Math.round(b.x + b.length / 2 - 9),
        y: b.y + b.width - 250,
        z: b.z - 250,
        length: 250,
        width: 250,
      },
    });
}

/** Kontejner 500 × 620 × 480 na kolečkách se sedákem. */
function container(c: SampleContext) {
  const [id] = cabinetAt(c, vec(4300, 3700), {
    ...{ width: 500, height: 620, depth: 450, plinth: 80, mark: 'E2', name: 'Kontejner na kolečkách' },
  });
  const { run, board } = piece(c, id);
  run('cabinet.setSpace', { path: [], front: 'drawers', drawers: 3 });
  run('cabinet.setUnderside', { kind: 'caster', height: 75 });
  run('cabinet.addFitting', {
    ...{ kind: 'upholstery', host: board('strop'), side: 'top', thickness: 50 },
    part: { template: 'upholstery-piped' },
  });
}

export const FURNITURE_BOARDS_SCENE: Sample = {
  key: 'menu-desky',
  title: 'Menu nábytku – klik na desku: čalounění, doplňky na bok, výřez, podpěra, kolečka (nabytek-menu)',
  kind: 'scena',
  date: '2026-12-26',
  description:
    'Vstupní skříň E1: na levém boku zvenku háčky a polička, na pravém zrcadlo, na příčce věšáková lišta a svislé ' +
    'kanály, na dolní polici čalouněný sedák, v horní polici výřez pro kabel a pod ní trojúhelníková podpěra. ' +
    'Kontejner E2 stojí na kolečkách a má sedák s lemem. Zapni ?flags=nabytek-menu a dvojklikem na skříň otevři ' +
    'editor. Zkus: Čalounění › vzor a klik na dvířka; klik na bok, Doplňky › Háčky, stranu a místo; klik na polici, ' +
    'Otvor nebo výřez; Desky a tvary › Trojúhelníková podpěra; u kontejneru Sokl a nohy › Viditelné nožky. ' +
    'Vybraná deska má v Nastavit rozměry, polohu, vzhled a zámek.',
  build(c) {
    c.run('wall.chain', {
      ...{ storeyId: c.storeyId, typeId: c.type('Zdivo 300'), closed: true },
      points: [vec(0, 0), vec(6000, 0), vec(6000, 4000), vec(0, 4000)],
    });
    entry(c);
    container(c);
  },
};
