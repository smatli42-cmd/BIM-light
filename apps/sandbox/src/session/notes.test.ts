// Upozornění příkazu (revize 39-1): co navázaný přepočet cestou smazal, ukáže sezení jako hlášku.
import type { Id } from '@bim-light/core';
import { describe, expect, it } from 'vitest';
import { Session } from './session.ts';

describe('revize 39-1: upozornění příkazu v sezení', () => {
  it('revize 39-1: zásuvka, která zanikne se zkrácenou stěnou, se ohlásí hláškou', () => {
    const s = new Session();
    const path = { kind: 'line', start: { x: 0, y: 0 }, end: { x: 6000, y: 0 } };
    const w = s.run('wall.create', { storeyId: s.storeyId, typeId: s.wallTypeId, path });
    const wallId = (w.ok ? w.created[0] : '') as Id;
    const typeId = Object.keys(s.model.electroTypes)[0];
    s.run('electro.create', { typeId, wallId, offset: 5000, side: 'ref' });
    expect(Object.keys(s.model.electroElements)).toHaveLength(1);
    const r = s.run('wall.moveEndpoint', { wallId, end: 'end', point: { x: 3000, y: 0 } });
    expect(r.ok).toBe(true);
    expect(Object.keys(s.model.electroElements)).toHaveLength(0);
    expect(s.toasts.map((t) => t.text)).toEqual(['Se stěnou zanikl 1 elektro prvek (Zpět ho vrátí).']);
  });
});
