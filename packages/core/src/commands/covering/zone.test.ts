import { describe, expect, it } from 'vitest';
import { fixture } from '../../testing/fixture.ts';
import { testBath } from '../../room-elevation/test-room.ts';
import { zonesFor } from '../../covering/zones.ts';

function bath() {
  const f = fixture();
  const b = testBath(f);
  const room = () => f.model.rooms[b.roomId]!;
  return { f, ...b, room };
}

describe('navrh-pohled-steny-edit 3: příkazy zón stěn', () => {
  it('covering.setZone bez stěny mění zóny místnosti (všechny stěny bez vlastních zón), jeden krok Zpět', () => {
    const { f, roomId, north, west, room } = bath();
    f.run('covering.setZone', { roomId, index: 1, top: 1500 });
    expect(zonesFor(room(), north, 'ref')[1]?.top).toBe(1500);
    expect(room().coverings?.wallZones?.[1]).toEqual({ typeId: 'cov-tiling-300x600', top: 1500 });
    expect(room().coverings?.wallOverrides ?? {}).toEqual({});
    f.editor.undo();
    expect(room().coverings?.wallZones?.[1]?.top).toBe(2100);
    expect(zonesFor(room(), west, 'ref')[1]?.top).toBe(2100);
  });

  it('covering.setZone se stěnou založí vlastní zóny ze zón místnosti a změní jen jednu zónu', () => {
    const { f, roomId, north, room } = bath();
    f.run('covering.setZone', { roomId, wallId: north, side: 'ref', index: 2, typeId: 'cov-tiling-300x600' });
    expect(room().coverings?.wallOverrides?.[`${north}:ref`]).toEqual([
      { typeId: 'cov-skirting-tiles', top: 100 },
      { typeId: 'cov-tiling-300x600', top: 2100 },
      { typeId: 'cov-tiling-300x600', top: null },
    ]);
    expect(room().coverings?.wallZones?.[2]?.typeId).toBe('cov-paint-white');
  });

  it('chybné výšky a neexistující zóna nebo typ příkaz odmítne', () => {
    const { f, roomId } = bath();
    expect(() => f.run('covering.setZone', { roomId, index: 1, top: 50 })).toThrow(/růst/);
    expect(() => f.run('covering.setZone', { roomId, index: 5, typeId: null })).toThrow(/neexistuje/);
    expect(() => f.run('covering.setZone', { roomId, index: 0, typeId: 'xx' })).toThrow(/neexistuje/);
    expect(() => f.run('covering.setZone', { roomId, index: 1, top: null })).toThrow(/poslední/);
  });

  it('covering.splitZone a covering.removeZone; covering.clearOverrides vrátí stěny k místnosti', () => {
    const { f, roomId, north, room } = bath();
    f.run('covering.splitZone', { roomId, at: 1200, typeId: 'cov-paint-white' });
    expect(room().coverings?.wallZones?.map((z) => z.top)).toEqual([100, 1200, 2100, null]);
    // Sloučení: zóna 1200–2100 zmizí, malba nad ní převezme její rozsah (sahá od 1200).
    f.run('covering.removeZone', { roomId, index: 2 });
    expect(room().coverings?.wallZones?.map((z) => z.top)).toEqual([100, 1200, null]);
    expect(room().coverings?.wallZones?.[2]?.typeId).toBe('cov-paint-white');
    expect(() => f.run('covering.splitZone', { roomId, at: 100 })).toThrow(/dělit/);
    f.run('covering.splitZone', { roomId, wallId: north, side: 'ref', at: 3000 });
    expect(room().coverings?.wallOverrides?.[`${north}:ref`]).toHaveLength(4);
    f.run('covering.clearOverrides', { roomId });
    expect(room().coverings?.wallOverrides).toEqual({});
    expect(() => f.run('covering.clearOverrides', { roomId })).toThrow(/vlastní/);
  });
});
