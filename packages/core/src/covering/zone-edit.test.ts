import { describe, expect, it } from 'vitest';
import { removeZoneAt, setZoneAt, splitZoneAt, zoneIndexAt, zoneTarget } from './zone-edit.ts';
import type { Room } from '../room/types.ts';

const Z = [
  { typeId: 'sokl', top: 100 },
  { typeId: 'obklad', top: 2100 },
  { typeId: 'malba', top: null },
];

describe('navrh-pohled-steny-edit 2: úpravy jedné zóny', () => {
  it('setZoneAt změní typ nebo horní hranu jen jedné zóny; index za poslední přidá zónu ke stropu', () => {
    expect(setZoneAt(Z, 1, { top: 1500 })[1]).toEqual({ typeId: 'obklad', top: 1500 });
    expect(setZoneAt(Z, 2, { typeId: null })).toEqual([Z[0], Z[1], { typeId: null, top: null }]);
    const short = [{ typeId: 'obklad', top: 1500 }];
    expect(setZoneAt(short, 1, { typeId: 'malba' })).toEqual([...short, { typeId: 'malba', top: null }]);
  });

  it('zoneIndexAt najde zónu podle výšky; splitZoneAt rozdělí, na hraně nic', () => {
    expect(zoneIndexAt(Z, 50)).toBe(0);
    expect(zoneIndexAt(Z, 100)).toBe(1);
    expect(zoneIndexAt(Z, 3000)).toBe(2);
    expect(splitZoneAt(Z, 1200, 'listela')).toEqual([
      Z[0],
      { typeId: 'obklad', top: 1200 },
      { typeId: 'listela', top: 2100 },
      Z[2],
    ]);
    expect(splitZoneAt(Z, 2500)).toEqual([Z[0], Z[1], { typeId: 'malba', top: 2500 }, Z[2]]);
    expect(splitZoneAt(Z, 2100)).toBeNull();
  });

  it('removeZoneAt: horní zóna převezme rozsah, poslední se sloučí se spodní, jediná zůstane', () => {
    expect(removeZoneAt(Z, 0)).toEqual([Z[1], Z[2]]);
    expect(removeZoneAt(Z, 2)).toEqual([Z[0], { typeId: 'obklad', top: null }]);
    expect(removeZoneAt([{ typeId: 'malba', top: null }], 0)).toBeNull();
  });

  it('zoneTarget: rozsah místnosti mění zóny místnosti, stěna s vlastními zónami vždy svoje', () => {
    const room = { coverings: { wallZones: Z, wallOverrides: { 'w2:ref': Z } } } as unknown as Room;
    expect(zoneTarget(room, 'w1', 'ref', 'room')).toEqual({});
    expect(zoneTarget(room, 'w1', 'ref', 'wall')).toEqual({ wallId: 'w1', side: 'ref' });
    expect(zoneTarget(room, 'w2', 'ref', 'room')).toEqual({ wallId: 'w2', side: 'ref' });
  });
});
