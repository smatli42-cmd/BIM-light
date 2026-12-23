// Výpis dílců a kování skříně drží s tělesy a materiály (revize 2026-12-24 RN-72 až RN-78, RN-93).
import { expect, it } from 'vitest';
import { cabinetFittings } from './handles.ts';
import { cabinetMaterialIds } from './materials.ts';
import { cabinetParts } from './parts.ts';
import { cabinetSolids } from './solids.ts';
import { shelfSpans } from './spans.ts';
import { materialUsage } from '../material/usage.ts';
import { fixture } from '../testing/fixture.ts';
import type { Cabinet } from './types.ts';

function cab(p: object = {}) {
  const f = fixture();
  const at = { storeyId: f.storeyId, point: { x: 0, y: 0 } };
  const id = f.run('cabinet.create', { ...at, width: 800, height: 700, depth: 400, ...p })[0] as string;
  const c = () => f.model.cabinets[id]!;
  const run = (n: string, q: object = {}) => f.run(n, { cabinetId: id, ...q });
  return { f, id, c, run };
}
const mat = (f: ReturnType<typeof fixture>, name: RegExp) =>
  Object.values(f.model.materials).find((m) => name.test(m.name))!;
const door = (c: Cabinet) => c.boards.find((b) => b.role === 'door')!;

it('STAV-nabytek (revize 2026-12-24): styl čela přepnutý z rámu na celoskleněný má materiál sklo', () => {
  const { f, c, run } = cab({ doors: 1 });
  run('cabinet.setFrontStyle', { path: [], template: 'ramove-dub' });
  const styleId = Object.keys(f.model.frontStyles)[0]!;
  f.run('frontStyle.update', { styleId, kind: 'glass' });
  const row = cabinetParts(f.model, c()).find((r) => r.role === 'glass')!;
  expect(row.material).toMatch(/sklo/i);
});
it('STAV-nabytek (revize 2026-12-24): nový celoskleněný styl ze šablony dřevěného rámu má materiál sklo', () => {
  const f = fixture();
  const [id] = f.run('frontStyle.create', { template: 'ramove-dub', kind: 'glass' });
  expect(f.model.materials[f.model.frontStyles[id as string]!.materialId as string]!.name).toMatch(/sklo/i);
});
it('STAV-nabytek (revize 2026-12-24): rámové čelo seříznuté šikminou je ve výpisu seříznuté', () => {
  const { f, c, run } = cab({ doors: 1, height: 2000 });
  run('cabinet.setFrontStyle', { path: [], template: 'ramove-dub' });
  run('cabinet.setSlope', { low: 'left', angle: 10, height: 1950, cover: false });
  const d = door(c());
  const s = cabinetSolids(f.model, c()).filter((x) => x.boardId === d.id);
  expect(s.some((x) => x.clipped)).toBe(true);
  const rows = cabinetParts(f.model, c()).filter((r) => r.boardIds.includes(d.id));
  expect(rows.some((r) => r.clipped)).toBe(true);
});
it('STAV-nabytek (revize 2026-12-24): integrované čelo spotřebiče nemá závěsy skříně', () => {
  const { f, c, run } = cab({});
  run('cabinet.setSpace', { path: [], front: 'integrated' });
  expect(c().boards.some((b) => b.role === 'door')).toBe(true);
  expect(cabinetFittings(c(), f.model).filter((r) => r.kind === 'hinge')).toEqual([]);
});
it('STAV-nabytek (revize 2026-12-24): čelo, do kterého se rám nevejde, má ve výpisu týž materiál jako ve 3D', () => {
  const { f, c, run } = cab({ doors: 0 });
  run('cabinet.setSpace', { path: [], front: 'drawers', drawers: 2 });
  run('cabinet.setFrontStyle', { path: [], template: 'ramove-dub' });
  run('cabinet.setSpace', { path: [], drawers: 6 });
  const d = c().boards.find((b) => b.role === 'drawerFront')!;
  const s = cabinetSolids(f.model, c()).filter((x) => x.boardId === d.id);
  const rows = cabinetParts(f.model, c()).filter((r) => r.boardIds.includes(d.id));
  expect(rows.map((r) => r.materialId)).toEqual(rows.map(() => s[0]!.materialId));
});
it('STAV-nabytek (revize 2026-12-24): výplň rámu není ve výpisu tlustší než čelo', () => {
  const { f, c, run } = cab({ doors: 1 });
  const [st] = f.run('frontStyle.create', { template: 'ramove-dub', infillThickness: 30 });
  run('cabinet.setFrontStyle', { path: [], styleId: st });
  const d = c().boards.find((b) => b.role === 'door')!;
  const row = cabinetParts(f.model, c()).find((r) => r.name === 'výplň deska')!;
  expect(row.thickness).toBeLessThanOrEqual(d.thickness);
});
it('STAV-nabytek (revize 2026-12-24): materiál lišty patří do materiálů skříně', () => {
  const { f, c, run } = cab({});
  f.run('frontStyle.create', { template: 'ramove-dub' });
  const m = mat(f, /dub.*masiv|masiv.*dub/i);
  run('cabinet.addProfilePart', { template: 'sokl-tvarovany', sides: ['front'], z: 0, materialId: m.id });
  expect(cabinetMaterialIds(c(), f.model)).toContain(m.id);
});
it('STAV-nabytek (revize 2026-12-24): použití materiálu počítá i lišty skříně', () => {
  const { f, run } = cab({});
  const [st] = f.run('frontStyle.create', { template: 'ramove-dub' });
  const m = mat(f, /dub.*masiv|masiv.*dub/i);
  f.run('frontStyle.delete', { styleId: st });
  run('cabinet.addProfilePart', { template: 'sokl-tvarovany', sides: ['front'], z: 0, materialId: m.id });
  expect(materialUsage(f.model, m.id).elements).toBe(1);
});
it('STAV-nabytek (revize 2026-12-24): lišta s vlastním dekorem ho má i ve výpisu', () => {
  const { f, c, run } = cab({});
  const [b] = run('cabinet.addBoard', {
    role: 'panel',
    orientation: 'front',
    x: 0,
    y: -20,
    z: 0,
    length: 100,
    width: 100,
  });
  run('cabinet.paint', { decor: 'ltd-oak', target: 'boards', boardIds: [b] });
  const m = c().boards.find((x) => x.id === b)!.materialId;
  run('cabinet.addProfilePart', { template: 'sokl-tvarovany', sides: ['front'], z: 0, materialId: m });
  const row = cabinetParts(f.model, c()).find((r) => r.name === 'lišta')!;
  const own = cabinetParts(f.model, c()).find((r) => r.boardIds.includes(b as string))!;
  expect(row.material).toBe(own.material);
  expect(row.decor).toBe(own.decor);
});
it('STAV-nabytek (revize 2026-12-24): police na jedné konzoli hlásí průhyb', () => {
  const { f, c, run } = cab({});
  const [b] = run('cabinet.addBoard', {
    role: 'shelfFixed',
    orientation: 'flat',
    x: 0,
    y: 0,
    z: 900,
    length: 2000,
    width: 250,
  });
  run('cabinet.addFitting', { kind: 'bracket', host: b, count: 1 });
  expect(shelfSpans(f.model, c()).find((x) => x.boardId === b)!.ok).toBe(false);
});
it('STAV-nabytek (revize 2026-12-24): výřez rámových dvířek se u vlysů neopisuje', () => {
  const { f, c, run } = cab({ doors: 1 });
  const d = () => c().boards.find((b) => b.role === 'door')!;
  run('cutout.add', { boardId: d().id, shape: 'rect', x: 400, y: 350, width: 200, depth: 200 });
  run('cabinet.setFrontStyle', { path: [], template: 'ramove-dub' });
  expect(
    cabinetParts(f.model, c())
      .filter((r) => r.role === 'door' && r.note.includes('výřez'))
      .map((r) => r.name),
  ).toEqual(['výplň deska']);
});

it('STAV-nabytek-atyp A3d (revize 2026-12-24): podklad lamel – deska není z filcu, vlastní materiál přežije tloušťku', () => {
  const { f, c, run } = cab();
  const felt = mat(f, /./).id;
  const board = c().boards.find((b) => b.role === 'carcass' && b.orientation === 'side')!;
  const host = { kind: 'board', id: board.id };
  const [id] = run('cabinet.addSlats', { host, backing: { materialId: felt } });
  const backing = () => c().slatClads?.[0]?.backing;
  run('cabinet.setSlats', { id, backing: { thickness: 12 } });
  expect(backing()).toEqual({ kind: 'felt', thickness: 12, materialId: felt });
  run('cabinet.setSlats', { id, backing: { kind: 'board' } });
  expect(backing()).toEqual({ kind: 'board', thickness: 12 });
});
