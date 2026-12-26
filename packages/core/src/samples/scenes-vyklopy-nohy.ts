// Scéna etapy 7 menu nábytku (docs/maketa-menu-nabytku.md): výklop, sklopná dvířka, LED pod policí, nohy a podnož z AI
// mimo stůl, šikmé kuželové nohy stolu a soustružený knoflík. Data vymyšlená.
import { vec, type Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { CustomTemplateDef } from '../item-template/custom-types.ts';
import type { Sample, SampleContext } from './types.ts';

/** Soustružený knoflík: rotace na čele dřív nešla. */
const KNOB: CustomTemplateDef = {
  ...{ name: 'Soustružený knoflík', markPrefix: 'UC', function: 'hardware', mounts: ['front'] },
  params: [{ key: 'průměr', label: 'Průměr', unit: 'mm', default: 32, min: 20, max: 60 }],
  roles: [{ key: 'metal', label: 'Kov' }],
  parts: [
    {
      ...{ id: 'k', name: 'Knoflík', role: 'metal', x: 'průměr/2', y: 'průměr/2', z: '0' },
      shape: {
        ...{ kind: 'revolve', axis: 'z' },
        profile: { points: [[0, 0], ['průměr/4', 0], ['průměr/4', 12], ['průměr/2', 24], [0, 26]] }, // prettier-ignore
      },
    },
  ],
};

const boardOf = (c: SampleContext, id: Id, shelf: boolean): string | undefined =>
  c.model.cabinets[id]?.boards.find((b) => (shelf ? b.role.startsWith('shelf') : b.gen === 'bottom'))?.id;

function cabinet(c: SampleContext, mark: string, name: string, point: Vec2, size: object): Id {
  return c.run('cabinet.create', { storeyId: c.storeyId, point, mark, name, ...size })[0] as Id;
}

function table(c: SampleContext, mark: string, point: Vec2, leg: object): void {
  const [id] = c.run('cabinet.createTable', {
    ...{ storeyId: c.storeyId, point, mark, name: 'Stůl', base: 'legs', template: 'round-25' },
    ...{ width: 1600, depth: 800, height: 750, inset: 60 },
  });
  const partId = c.model.cabinets[id as Id]?.profileParts?.[0]?.id;
  c.run('cabinet.setTableLeg', { cabinetId: id, partId, all: true, ...leg });
}

export const FLAPS_LEGS_SCENE: Sample = {
  key: 'vyklopy-nohy',
  title: 'Nábytek – výklop, LED pásek, nohy z AI a šikmé nohy stolu',
  kind: 'scena',
  date: '2026-12-26',
  description:
    'Horní skříňka H1 s výklopem nahoru a H2 se sklopnými dvířky, pod policí i pod dnem LED pásek. Pod nimi komoda K1 ' +
    'na kuželových nohách a K2 na ližinách, lavice L1 na stejných nohách. Stůl J1 má čtyři šikmé kuželové nohy, J2 ' +
    'vlásenkové. Zkus: vyber H1 a zapni ve 3D otevřená dvířka; změň její šířku, pásek se protáhne; změň rozměry ' +
    'stolu J1, nohy zůstanou souměrné.',
  build(c) {
    // Jen dvě stěny, ať je nábytek ve 3D vidět.
    c.run('wall.chain', {
      ...{ storeyId: c.storeyId, typeId: c.type('Zdivo 300') },
      points: [vec(0, 0), vec(0, 4000), vec(5600, 4000)],
    });
    const [knob] = c.run('itemTemplate.create', { definition: KNOB });
    const handle = { template: knob };
    (['top', 'bottom'] as const).forEach((hinge, i) => {
      const size = { width: 900, height: 400, depth: 350, plinth: 0, elevation: 1450 };
      const id = cabinet(c, `H${i + 1}`, 'Horní skříňka', vec(600 + i * 1100, 3650), size);
      c.run('cabinet.setSpace', { cabinetId: id, path: [], front: 'door', hinge, shelves: 1, handle });
      c.run('cabinet.addFitting', { cabinetId: id, kind: 'led', host: boardOf(c, id, true) });
      c.run('cabinet.addFitting', {
        cabinetId: id,
        kind: 'led',
        host: boardOf(c, id, false),
        recessed: true,
      });
    });
    const feet = { kind: 'foot', height: 150, part: { template: 'turned-leg' } };
    const low = { width: 900, height: 750, depth: 400 };
    const k1 = cabinet(c, 'K1', 'Komoda', vec(600, 3600), low);
    const k2 = cabinet(c, 'K2', 'Komoda', vec(1700, 3600), { ...low, width: 1000 });
    for (const id of [k1, k2]) c.run('cabinet.setSpace', { cabinetId: id, path: [], front: 'doors', handle });
    c.run('cabinet.setUnderside', { cabinetId: k1, ...feet });
    c.run('cabinet.setUnderside', {
      cabinetId: k2,
      kind: 'base',
      height: 120,
      part: { template: 'sled-base' },
    });
    const at = { storeyId: c.storeyId, point: vec(3200, 3500) };
    const [bench] = c.run('cabinet.createFromTemplate', { template: 'bench', ...at });
    c.run('cabinet.update', { cabinetId: bench, mark: 'L1', name: 'Lavice' });
    c.run('cabinet.setUnderside', { cabinetId: bench, ...feet });
    table(c, 'J1', vec(700, 1200), { tilt: 10, tip: 15 });
    table(c, 'J2', vec(3000, 1200), { part: { template: 'hairpin-leg' } });
  },
};
