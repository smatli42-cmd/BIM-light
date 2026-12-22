// Scéna D (docs/STAV-tvary-3d.md, uživatel 2026-12-22): vlastní díly nábytku z 3D předmětů – podnože stolů,
// podpěry polic a úchytka jedním mechanismem. Vzory knihovny a jedna vlastní trubková podnož; data vymyšlená.
import { vec, type Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { CustomTemplateDef, PartDef } from '../item-template/custom-types.ts';
import { ROUND_STIRRUP } from '../item-template/example-handles.ts';
import type { Sample, SampleContext } from './types.ts';

/** Ohýbaná noha: stojí svisle v rohu, ohybem jde ke středu a svisle dosedne pod desku. */
const leg = (id: string, name: string, left: boolean, back: boolean): PartDef => {
  const across = (v: string) => (left ? v : `šířka - trubka - (${v})`);
  const along = (v: string) => (back ? v : `hloubka - trubka - (${v})`);
  return {
    ...{ id, name, role: 'metal', x: 'trubka/2', y: 'trubka/2', z: '0' },
    shape: {
      ...{ kind: 'tube', d: 'trubka', wall: 2, bend: '2*trubka' },
      path: [
        { x: across('0'), y: along('0'), z: 0 },
        { x: across('0'), y: along('0'), z: '0.35*výška' },
        { x: across('šířka*0.3'), y: along('hloubka*0.3'), z: '0.8*výška' },
        { x: across('šířka*0.3'), y: along('hloubka*0.3'), z: 'výška - 6' },
      ],
    },
  };
};

/** Vlastní podnož z ohýbaných trubek pod kulatý stůl (tělesa ze sítí). */
export const TUBE_BASE: CustomTemplateDef = {
  name: 'Trubková podnož',
  markPrefix: 'PD',
  function: 'hardware',
  mounts: ['tableBase'],
  takes: { width: 'šířka', depth: 'hloubka', height: 'výška' },
  params: [
    { key: 'šířka', label: 'Šířka', unit: 'mm', default: 700, min: 300, max: 1500 },
    { key: 'hloubka', label: 'Hloubka', unit: 'mm', default: 700, min: 300, max: 1500 },
    { key: 'výška', label: 'Výška', unit: 'mm', default: 725, min: 300, max: 1200 },
    { key: 'trubka', label: 'Průměr trubky', unit: 'mm', default: 32, min: 16, max: 60 },
  ],
  derived: [],
  checks: [],
  roles: [{ key: 'metal', label: 'Kov' }],
  parts: [
    leg('zl', 'Noha vzadu vlevo', true, true),
    leg('zp', 'Noha vzadu vpravo', false, true),
    leg('pl', 'Noha vpředu vlevo', true, false),
    leg('pp', 'Noha vpředu vpravo', false, false),
    {
      ...{
        id: 't',
        name: 'Talíř pod desku',
        role: 'metal',
        shape: { kind: 'cylinder', axis: 'z', sides: 48 },
      },
      ...{ x: 'šířka*0.2', y: 'hloubka*0.2', z: 'výška - 6', dx: 'šířka*0.6', dy: 'hloubka*0.6', dz: '6' },
    },
  ],
};

function table(c: SampleContext, mark: string, name: string, point: Vec2, size: object): Id {
  const [id] = c.run('cabinet.createTable', {
    storeyId: c.storeyId,
    point,
    mark,
    name,
    height: 750,
    ...size,
  });
  return id as Id;
}

/** Nástěnná police délky `width` zády ke stěně s ohýbanými konzolemi. */
function wallShelf(c: SampleContext, mark: string, point: Vec2, width: number, elevation: number): Id {
  const size = { width, height: 400, depth: 250 };
  const [id] = c.run('cabinet.create', { storeyId: c.storeyId, point, mark, ...size });
  c.run('cabinet.fromTemplate', { cabinetId: id, template: 'shelf-wall' });
  c.run('cabinet.update', { cabinetId: id, name: 'Police na konzolích', elevation });
  const cab = c.model.cabinets[id as Id];
  const [board, fitting] = [cab?.boards[0]?.id, cab?.fittings?.[0]?.id];
  c.run('cabinet.setBoard', { cabinetId: id, boardId: board, length: width });
  c.run('cabinet.updateFitting', { cabinetId: id, fittingId: fitting, part: { template: 'bent-bracket' } });
  return id as Id;
}

export const CUSTOM_PARTS_SCENE: Sample = {
  key: 'vlastni-dily',
  title: 'Vlastní díly nábytku – podnože stolů, podpěry polic a úchytka z 3D předmětů',
  kind: 'scena',
  date: '2026-12-22',
  description:
    'Jídelní stůl J1 2 200 × 950 na dvou rámech X, pracovní stůl J2 1 600 × 800 na lichoběžníkovém rámu, kulatý ' +
    'stůl J3 ø 1 100 na vlastní trubkové podnoži, nástěnné police P1 a P2 na ohýbaných konzolích a skříňka K1 ' +
    's policí na konzolích a vlastním madlem. Zkus: vyber J1 › Upravit v editoru › Podnož – klikni na jinou ' +
    'dlaždici nebo zvol jednu podnož; změň šířku stolu, podnož jde s ní. U police P1 klikni na konzoli a změň ' +
    'počet nebo tvar. Nábytek › Vlastní šablony › Rám X › Upravit – změň tloušťku jeklu, změní se oba rámy; ' +
    'volba „Slouží jako“ je v sekci Předmět.',
  build(c) {
    // Jen dvě stěny, ať je nábytek ve 3D vidět.
    c.run('wall.chain', {
      ...{ storeyId: c.storeyId, typeId: c.type('Zdivo 300') },
      points: [vec(0, 0), vec(0, 4800), vec(6600, 4800)],
    });
    table(c, 'J1', 'Jídelní stůl', vec(500, 2500), {
      ...{ width: 2200, depth: 950, basePart: { template: 'x-frame' } },
    });
    table(c, 'J2', 'Pracovní stůl', vec(500, 500), {
      ...{ width: 1600, depth: 800, basePart: { template: 'trapezoid-frame' } },
    });
    const [tube] = c.run('itemTemplate.create', { definition: TUBE_BASE });
    table(c, 'J3', 'Kulatý stůl', vec(4000, 1500), {
      ...{ shape: 'round', width: 1100, basePart: { template: tube } },
    });
    // Zadní stěna má líc na y = 4800.
    wallShelf(c, 'P1', vec(500, 4550), 1000, 1500);
    wallShelf(c, 'P2', vec(1800, 4550), 1700, 1500);
    const at = { storeyId: c.storeyId, point: vec(4300, 4450), mark: 'K1', name: 'Skříňka' };
    const [k1] = c.run('cabinet.create', { ...at, width: 900, height: 900, depth: 350 });
    c.run('cabinet.splitSpace', { cabinetId: k1, path: [], dir: 'rows' });
    const [stirrup] = c.run('itemTemplate.create', { definition: ROUND_STIRRUP });
    const handle = { template: stirrup };
    c.run('cabinet.setSpace', { cabinetId: k1, path: [0], front: 'doors', handle });
    c.run('cabinet.setSpace', { cabinetId: k1, path: [1], front: 'none', shelves: 0 });
    const cab = c.model.cabinets[k1 as Id];
    const host = cab?.boards.find((b) => b.gen?.startsWith('bar:'))?.id;
    if (host)
      c.run('cabinet.addFitting', {
        cabinetId: k1,
        kind: 'bracket',
        host,
        part: { template: 'bent-bracket' },
      });
    c.run('section.create', {
      ...{ start: vec(400, 3700), end: vec(6200, 3700), direction: 'left', kind: 'elevation', scale: 25 },
    });
    c.run('section.create', { start: vec(590, 100), end: vec(590, 5300), direction: 'right', scale: 25 });
  },
};
