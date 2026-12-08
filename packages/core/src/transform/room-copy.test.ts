// Kopie místnosti se stěnami v témže projektu (chyba nalezená při kroku kopie mezi projekty 2026-12-08):
// povrchy místnosti se odkazují logicky `wallId:strana` (základ 14) – kopie místnosti musí mířit na kopie stěn.
import { describe, expect, it } from 'vitest';
import { vec } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import { project, roomWalls } from '../clipboard/testing.ts';

describe('kopie místnosti s povrchy', () => {
  it('kopie mezi projekty (oprava cestou): přepis obkladu, plocha a počátek spárořezu kopie místnosti míří na kopie stěn', () => {
    const p = project(1);
    const walls = roomWalls(p);
    const [roomId] = p.run('room.create', { storeyId: p.storeyId, point: vec(2000, 1500) });
    const tile = p.byName('coveringTypes', 'Obklad 300×600 bílý');
    p.run('covering.assign', { roomId, place: 'walls', typeId: tile, wallId: walls[1], side: 'ref' });
    const made = p.run('selection.copy', { wallIds: walls, roomIds: [roomId], vector: vec(10000, 0) });
    const copy = made.map((id) => p.model.rooms[id]).find(Boolean);
    const keys = Object.keys(copy?.coverings?.wallOverrides ?? {});
    expect(keys).toHaveLength(1);
    const wallId = keys[0]?.split(':')[0] as Id;
    expect(made).toContain(wallId);
    // Originál drží svůj klíč.
    expect(Object.keys(p.model.rooms[roomId as Id]?.coverings?.wallOverrides ?? {})).toEqual([
      `${walls[1]}:ref`,
    ]);
  });
});
