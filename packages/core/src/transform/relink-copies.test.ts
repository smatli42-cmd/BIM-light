// Revize 2026-12-24 (RD-31, RD-36): prvky zkopírované společně drží pohromadě – vazba kopie míří na kopii.
import { describe, expect, it } from 'vitest';
import { createCoreRegistry } from '../commands/all.ts';
import { Editor } from '../commands/editor.ts';
import { vec } from '../geometry/index.ts';
import { createGlobalId, sequentialIds, type Id } from '../ids/index.ts';
import { checkIntegrity } from '../integrity/index.ts';
import type { Model } from '../model/types.ts';
import { buildSample, findSample } from '../samples/index.ts';
import { fixture, room } from '../testing/fixture.ts';
import { relinkCopies } from './relink-copies.ts';

const MIRROR = { a: vec(20000, 0), b: vec(20000, 1000) };

/** Místnost 4 × 3 m se stropem (stěny k desce), sedlovou střechou, stěnou a stropem napojenými na střechu. */
function house() {
  const f = fixture();
  const walls = room(f);
  const rect = { a: vec(-300, -300), b: vec(4300, 3300) };
  const slabType = Object.values(f.model.slabTypes).find((t) => t.name === 'ŽB strop 250')?.id;
  const [slab = ''] = f.run('slab.create', { storeyId: f.storeyId, typeId: slabType, rect, topOffset: 3000 });
  f.run('wall.attachTop', { wallIds: walls.slice(0, 3), slabId: slab });
  const [roof = ''] = f.run('roof.create', {
    storeyId: f.storeyId,
    typeId: 'roof-type-tiles-240',
    rect,
    shape: 'gable',
    slope: 35,
    refOffset: 3200,
  });
  f.run('wall.attachRoof', { wallIds: [walls[3]], roofId: roof });
  return { f, walls, slab, roof };
}
const copies = (f: ReturnType<typeof fixture>, ids: readonly Id[], category: string) =>
  ids.flatMap((id) => (f.model.elements[id]?.category === category ? [f.model.elements[id]] : []));

describe('revize 2026-12-24 RD-31: vazby mezi společně zkopírovanými prvky', () => {
  it.each([
    ['posun', 'selection.copy', { vector: vec(60000, 0) }],
    ['zrcadlení', 'selection.transform', { mirror: MIRROR, copy: true }],
  ])('RD-31: %s – stěny drží kopii stropu a střechy, ne originál', (_n, name, extra) => {
    const { f, walls, slab, roof } = house();
    const made = f.run(name, { wallIds: walls, slabIds: [slab], roofIds: [roof], ...extra });
    const [s] = copies(f, made, 'slab');
    const [r] = copies(f, made, 'roof');
    const ws = copies(f, made, 'wall').map((w) => f.wall((w as { id: Id }).id));
    expect(ws.filter((w) => w.height.top.kind === 'slab').map((w) => w.height.top)).toEqual(
      Array.from({ length: 3 }, () => expect.objectContaining({ slabId: s?.id }) as object),
    );
    expect(ws.flatMap((w) => w.roofAttach?.roofId ?? [])).toEqual([r?.id]);
    f.run('selection.delete', { slabIds: [slab], roofIds: [roof], wallIds: walls });
    expect(f.wall(ws[0]?.id ?? '').height.top.kind).toBe('slab');
    expect(checkIntegrity(f.model)).toEqual([]);
  });

  it.each([
    ['vedle', {}],
    ['na jiné podlaží', { storeyId: 'nové' }],
  ])(
    'RD-31: dům zkopírovaný %s se střechou má připojené všechny stěny, i ty přesně na jejím okraji',
    (_n, to) => {
      const m = buildSample(findSample('krov')!, sequentialIds());
      const e = new Editor(m, { registry: createCoreRegistry(), newId: () => createGlobalId() });
      const of = (c: string) => Object.values(m.elements).flatMap((x) => (x.category === c ? [x.id] : []));
      const [wallIds, roofIds] = [of('wall'), of('roof')];
      const storey = e.execute('storey.create', { name: 'Nové', elevation: 30000, height: 3000 });
      const target = 'storeyId' in to && storey.ok ? { storeyId: storey.created[0] } : {};
      const r = e.execute('selection.copy', { wallIds, roofIds, vector: vec(20000, 0), ...target });
      const made = r.ok ? r.created.flatMap((id) => e.model.elements[id] ?? []) : [];
      const roof = made.find((x) => x.category === 'roof')?.id;
      const attached = made.flatMap((x) => (x.category === 'wall' ? [x.roofAttach?.roofId] : []));
      expect(attached).toEqual([roof, roof, roof, roof]);
    },
  );

  it('RD-31: samotná stěna odnesená pryč se od střechy odpojí, pod touž střechou zůstane připojená', () => {
    const { f, walls, roof } = house();
    const at = (y: number) => {
      const [id = ''] = f.run('selection.copy', { wallIds: [walls[3]], vector: vec(0, y) });
      return f.wall(id).roofAttach?.roofId;
    };
    expect(at(1500)).toBe(roof);
    expect(at(60000)).toBeUndefined();
  });

  it('RD-36: dělení plochy místnosti míří v kopii na kopii stěny i okna, od kterého se měří', () => {
    const { f, walls } = house();
    const [win = ''] = f.run('opening.create', { wallId: walls[0], offset: 1000, width: 900 });
    const [r = ''] = f.run('room.create', { storeyId: f.storeyId, point: vec(2000, 1500), name: 'Pokoj' });
    const divisions = { [`${walls[0]}:ref`]: { lines: [{ from: `opening:${win}:left` }] } };
    const old = f.model.rooms[r];
    const model = { ...f.model, rooms: { [r]: { ...old, coverings: { divisions } } } } as unknown as Model;
    const map = new Map([
      [walls[0] as Id, 'nova-stena'],
      [win, 'nove-okno'],
      [r, r],
    ]);
    expect(relinkCopies(model, [map]).rooms[r]?.coverings?.divisions).toEqual({
      'nova-stena:ref': { lines: [{ from: 'opening:nove-okno:left' }] },
    });
  });
});
