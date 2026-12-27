// Úchytky (připomínka uživatele 2026-12-11 / 6, E3): kování přihrádky – poloha podle čela a strany pantu,
// tělesa před čelem (pohled, 3D), seznam kování, bez úchytky = nic, Zpět.
import { describe, expect, it } from 'vitest';
import { vec } from '../geometry/index.ts';
import { fixture } from '../testing/fixture.ts';
import { drawCabinetEditorView } from './editor-view.ts';
import { boardBox } from './frame.ts';
import { cabinetFittings, cabinetHandles } from './handles.ts';
import { cabinetRails } from './rails.ts';
import { laidSpaces } from './spaces.ts';
import { cabinetSolids } from './solids.ts';
import type { Cabinet } from './types.ts';

const P = 'připomínka 6 / E3 úchytky';
/** Bez závěsů a výsuvů (mají vlastní testy dole). */
const noFrontHw = <T extends { kind: string }>(rows: T[]) =>
  rows.filter((r) => r.kind !== 'hinge' && r.kind !== 'runner');

function cab(height = 2000) {
  const f = fixture();
  const [id] = f.run('cabinet.create', {
    storeyId: f.storeyId,
    point: vec(0, 0),
    width: 1000,
    height,
    depth: 600,
  });
  const cid = id as string;
  f.run('cabinet.splitSpace', { cabinetId: cid, path: [], dir: 'cols' });
  f.run('cabinet.setSpace', { cabinetId: cid, path: [0], front: 'door', hinge: 'right' });
  f.run('cabinet.setSpace', { cabinetId: cid, path: [1], front: 'drawers', drawers: 3 });
  return { f, id: cid, c: () => f.model.cabinets[cid] as Cabinet };
}

describe('E3 – úchytky', () => {
  it(`${P}: madlo dvířek u strany úchytky (pant vpravo → madlo vlevo), vysoká skříň ve výšce 1050`, () => {
    const { f, id, c } = cab();
    f.run('cabinet.setSpace', {
      cabinetId: id,
      path: [0],
      handle: { template: 'handleBar', params: { length: 160 } },
    });
    const [h] = cabinetHandles(c(), f.model);
    const door = boardBox(c().boards.find((b) => b.id === h!.frontId)!);
    expect(h!.box!.x + h!.box!.dx / 2).toBe(door.x + 40);
    expect(h!.box!.z + h!.box!.dz / 2).toBe(1050);
    // Před čelem (y menší než líc dvířek).
    expect(h!.box!.y + h!.box!.dy).toBe(door.y);
  });

  it(`${P}: spodní skříňka – madlo u horního okraje; zásuvky – knoflík uprostřed každého čela`, () => {
    const { f, id, c } = cab(800);
    f.run('cabinet.setSpace', { cabinetId: id, path: [0], handle: { template: 'handleBar' } });
    f.run('cabinet.setSpace', { cabinetId: id, path: [1], handle: { template: 'handleKnob' } });
    const hs = cabinetHandles(c(), f.model);
    const bar = hs.find((h) => h.kind === 'bar')!;
    const door = boardBox(c().boards.find((b) => b.id === bar.frontId)!);
    expect(door.z + door.dz - (bar.box!.z + bar.box!.dz)).toBe(60);
    const knobs = hs.filter((h) => h.kind === 'knob');
    expect(knobs).toHaveLength(3);
    for (const k of knobs) {
      const fr = boardBox(c().boards.find((b) => b.id === k.frontId)!);
      expect(k.box!.z + k.box!.dz / 2).toBeCloseTo(fr.z + fr.dz / 2, 6);
    }
    expect(noFrontHw(cabinetFittings(c(), f.model))).toEqual([
      { name: 'Madlo rozteč 160 mm', kind: 'bar', length: 160, count: 1 },
      { name: 'Knoflík Ø 30 mm', kind: 'knob', length: 30, count: 3 },
    ]);
  });

  it(`${P}: tělesa úchytek ve 3D a v pohledu na čelo; null úchytku zruší; Zpět`, () => {
    const { f, id, c } = cab();
    const before = drawCabinetEditorView(f.model, id, 'front').primitives.length;
    f.run('cabinet.setSpace', { cabinetId: id, path: [1], handle: { template: 'handleEdge' } });
    const own = cabinetSolids(f.model, c()).filter((s) => s.boardId.startsWith('handle:'));
    expect(new Set(own.map((s) => s.boardId)).size).toBe(3);
    expect(drawCabinetEditorView(f.model, id, 'front').primitives.length).toBeGreaterThan(before);
    f.run('cabinet.setSpace', { cabinetId: id, path: [1], handle: null });
    expect(cabinetHandles(c(), f.model)).toEqual([]);
    f.editor.undo();
    expect(cabinetHandles(c(), f.model)).toHaveLength(3);
  });

  it(`E3 šatní tyč: přes světlost přihrádky 60 mm pod horní deskou, uprostřed hloubky, kování, za dvířky čárkovaně`, () => {
    const { f, id, c } = cab();
    f.run('cabinet.setSpace', { cabinetId: id, path: [0], rail: true, shelves: 0 });
    const [r] = cabinetRails(c());
    const sp = laidSpaces(c()).spaces[0]!.rect;
    expect(r!.box.x).toBe(sp.x0 + 2);
    expect(r!.box.z + r!.box.dz / 2).toBe(sp.z1 - 60);
    expect(noFrontHw(cabinetFittings(c(), f.model))).toEqual([
      {
        name: `Šatní tyč ovál 30 × 15, délka ${r!.length} mm (2 držáky)`,
        kind: 'rail',
        length: r!.length,
        count: 1,
      },
    ]);
    const hidden = drawCabinetEditorView(f.model, id, 'front').primitives.filter(
      (p) => p.source.role === `skrytý dílec rail:0:t1`,
    );
    // Tyč a dva držáky (skutečný tvar tyče 2026-12-25); hranu držáku společnou s tyčí nebo bokem kreslí jen jeden
    // z nich (připomínka 2026-12-27), z držáku proto zbudou rohy nad tyčí a pod ní.
    const xs = hidden.map((p) => (p.kind === 'line' ? p.points.map((q) => q.x) : []));
    const [rod, ...holders] = xs;
    expect(hidden[0]).toMatchObject({ closed: true });
    expect(holders.map((h) => [Math.min(...h), Math.max(...h)])).toEqual(
      [0, 0, 1, 1].map((end) =>
        end ? [Math.max(...rod!), Math.max(...rod!) + 5] : [Math.min(...rod!) - 5, Math.min(...rod!)],
      ),
    );
  });

  it(`E3 šatní tyč / kontrola E3: v přihrádce užší než 100 mm tyč není (ani těleso, ani řádek kování)`, () => {
    const { f, id, c } = cab();
    f.run('cabinet.setSpaceSize', { cabinetId: id, path: [0], size: 80 });
    f.run('cabinet.setSpace', { cabinetId: id, path: [0], rail: true, front: 'none' });
    expect(cabinetRails(c())).toEqual([]);
    expect(cabinetFittings(c(), f.model).filter((x) => x.kind === 'rail')).toEqual([]);
  });

  it(`${P}: tlačný otvírač – v seznamu kování, bez tělesa`, () => {
    const { f, id, c } = cab();
    f.run('cabinet.setSpace', { cabinetId: id, path: [0], handle: { template: 'push' } });
    expect(cabinetSolids(f.model, c()).some((s) => s.boardId.startsWith('handle:'))).toBe(false);
    expect(noFrontHw(cabinetFittings(c(), f.model))).toEqual([
      { name: 'Tlačný otvírač', kind: 'push', length: 0, count: 1 },
    ]);
  });
});

describe('kování čel – závěsy a výsuvy (test pult recepce přes MCP 2026-12-17)', () => {
  const Q = 'STAV-nabytek-atyp / mezery recepce 1';
  it(`${Q}: dvířka 2000 mm = 4 závěsy, 3 zásuvky = 3 páry výsuvů jedné délky`, () => {
    const { f, c } = cab();
    const rows = cabinetFittings(c(), f.model);
    expect(rows.find((r) => r.kind === 'hinge')?.count).toBe(4);
    const runners = rows.filter((r) => r.kind === 'runner');
    expect(runners).toHaveLength(1);
    expect(runners[0]).toMatchObject({ count: 3, name: `Výsuv zásuvky ${runners[0]!.length} mm (pár)` });
    expect(runners[0]!.length).toBeGreaterThanOrEqual(250);
  });

  it(`${Q}: nízká skříňka – dvířka 800 mm mají 2 závěsy; kratší zásuvka má vlastní řádek výsuvu`, () => {
    const { f, id, c } = cab(800);
    f.run('cabinet.setSpace', { cabinetId: id, path: [1], drawerDepth: 300 });
    const rows = cabinetFittings(c(), f.model);
    expect(rows.find((r) => r.kind === 'hinge')?.count).toBe(2);
    expect(rows.filter((r) => r.kind === 'runner').map((r) => r.length)).toEqual([300]);
  });
});
