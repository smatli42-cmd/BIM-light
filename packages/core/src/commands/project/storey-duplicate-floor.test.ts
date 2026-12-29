// Zkušební stavby 2026-12-29 (docs/revize/2026-12-29-zkusebni-stavby.md): podlahy v zkopírovaném podlaží.
import { describe, expect, it } from 'vitest';
import { vec } from '../../geometry/index.ts';
import type { Id } from '../../ids/index.ts';
import { checkIntegrity } from '../../integrity/check.ts';
import type { Slab } from '../../slab/types.ts';
import { fixture } from '../../testing/fixture.ts';

describe('zkušební stavby 1-2: podlaha podle místnosti v kopii podlaží', () => {
  it('sleduje kopii místnosti: po smazání dveří v ní nezůstane výběžek pod zdí', () => {
    const f = fixture();
    const storeyId = f.storeyId;
    const walls = f.run('wall.rectangle', {
      storeyId,
      typeId: f.type('Zdivo 300'),
      a: vec(0, 0),
      b: vec(4000, 3000),
    });
    f.run('opening.create', { wallId: walls[0], offset: 1500, width: 900, height: 1970, sill: 0 });
    const [roomId] = f.run('room.create', { storeyId, point: vec(2000, 1500) });
    const typeId = Object.values(f.model.slabTypes).find((t) => t.name.startsWith('Podlaha'))?.id;
    const [floor] = f.run('slab.create', { storeyId, typeId, roomId });
    const made = f.run('storey.duplicate', { storeyId });

    const slabOf = (id: Id | undefined) => f.model.elements[id as Id] as Slab;
    const copy = made.map(slabOf).find((e) => e?.category === 'slab') as Slab;
    const room = Object.values(f.model.rooms).find((r) => r.storeyId === made[0]);
    expect(copy.link).toEqual({ kind: 'room', roomId: room?.id });
    expect(copy.outline).toHaveLength(8);

    const door = Object.values(f.model.openings).find((o) => made.includes(o.hostId));
    f.run('opening.delete', { openingIds: [door?.id] });
    expect(slabOf(copy.id).outline).toHaveLength(4);
    // Originál se nezměnil.
    expect(slabOf(floor).outline).toHaveLength(8);
    expect(checkIntegrity(f.model)).toEqual([]);
  });
});
