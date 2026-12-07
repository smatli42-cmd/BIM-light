import { describe, expect, it } from 'vitest';
import type { Vec2 } from '../geometry/index.ts';
import { checkIntegrity } from '../integrity/check.ts';
import { fixture } from '../testing/fixture.ts';
import { elevationPanels } from './panels.ts';
import { testBath } from './test-room.ts';

describe('rozhodnuti-prvky-stavby / 9 spárořez: výkres obkladu a smazání místnosti', () => {
  it('základ 6: smazání místnosti smaže i její výkresy, model zůstane celistvý a Zpět vrátí oba', () => {
    const f = fixture();
    const { roomId } = testBath(f);
    const [id] = f.run('roomElevation.create', { roomId });
    f.run('selection.delete', { roomIds: [roomId] });
    expect(f.model.rooms[roomId]).toBeUndefined();
    expect(f.model.roomElevations[id as string]).toBeUndefined();
    expect(checkIntegrity(f.model)).toEqual([]);
    f.editor.undo();
    expect(f.model.rooms[roomId]).toBeDefined();
    expect(f.model.roomElevations[id as string]).toBeDefined();
    expect(checkIntegrity(f.model)).toEqual([]);
  });

  it('Revit: smazaná stěna výkres na ni nesmaže, kresba ohlásí prázdný pohled a celistvost je v pořádku', () => {
    const f = fixture();
    const { roomId } = testBath(f);
    const panel = elevationPanels(f.model, f.model.rooms[roomId]!, null, 25)[0]!;
    const wallId = panel.wallId as string;
    const [id] = f.run('roomElevation.create', { roomId, wallId, side: panel.side });
    f.run('selection.delete', { wallIds: [wallId] });
    expect(f.model.roomElevations[id as string]).toBeDefined();
    expect(checkIntegrity(f.model)).toEqual([]);
  });
});

describe('fronta-nalezu R1207-5: výkres stěny po smazání stěny – poznat a přesměrovat', () => {
  function orphan() {
    const f = fixture();
    const { roomId } = testBath(f);
    const [a] = elevationPanels(f.model, f.model.rooms[roomId]!, null, 25);
    const [id] = f.run('roomElevation.create', { roomId, wallId: a!.wallId, side: a!.side });
    const old = f.model.elements[a!.wallId as string] as unknown as { path: { start: Vec2; end: Vec2 } };
    f.run('selection.delete', { wallIds: [a!.wallId] });
    // Uživatel stěnu nakreslí znovu (nové id) – výkres na ni míří jen přesměrováním.
    f.line(old.path.start, old.path.end, { typeId: f.type('Zdivo 300') });
    const b = elevationPanels(f.model, f.model.rooms[roomId]!, null, 25).find((x) => x.mark === a!.mark);
    const list = () =>
      (f.editor.query('roomElevation.list', { roomId }) as { data: unknown }).data as {
        id: string;
        face: string | null;
        faceMissing: boolean;
      }[];
    return { f, roomId, id: id as string, other: b!, list };
  }

  it('R1207-5: roomElevation.list ohlásí výkres bez stěny (faceMissing), celý pohled místnosti ne', () => {
    const { f, roomId, id, list } = orphan();
    const [whole] = f.run('roomElevation.create', { roomId });
    expect(list().find((x) => x.id === id)?.faceMissing).toBe(true);
    expect(list().find((x) => x.id === whole)?.faceMissing).toBe(false);
  });

  it('R1207-5: roomElevation.update přesměruje výkres na jinou stěnu místnosti nebo na celou místnost; Zpět vrátí', () => {
    const { f, id, other, list } = orphan();
    f.run('roomElevation.update', { roomElevationId: id, wallId: other.wallId, side: other.side });
    expect(list().find((x) => x.id === id)).toMatchObject({ faceMissing: false });
    expect(f.model.roomElevations[id]?.face).toBe(`${other.wallId}:${other.side}`);
    f.run('roomElevation.update', { roomElevationId: id, wallId: null });
    expect(f.model.roomElevations[id]?.face).toBeNull();
    f.editor.undo();
    f.editor.undo();
    expect(list().find((x) => x.id === id)?.faceMissing).toBe(true);
    expect(() =>
      f.run('roomElevation.update', { roomElevationId: id, wallId: 'nic', side: 'ref' }),
    ).toThrow();
    expect(checkIntegrity(f.model)).toEqual([]);
  });
});
