import { describe, expect, it } from 'vitest';
import { fixture } from '../testing/fixture.ts';
import { elevationOrigins, originParams } from './origins.ts';
import { testBath } from './test-room.ts';

describe('rozhodnuti-prvky-stavby / 9 spárořez: posun počátku ve výkresu obkladu', () => {
  it('tažení křížku stěny = covering.setOrigin se stejným posunem v rovině líce, jeden krok Zpět', () => {
    const f = fixture();
    const { roomId } = testBath(f);
    const [id] = f.run('roomElevation.create', { roomId });
    const os = elevationOrigins(f.model, id!);
    const a = os.find((o) => o.panel.mark === 'A' && o.key.includes(':'))!;
    const p = originParams(a, { x: 120, y: -40 });
    expect(p).toMatchObject({ roomId, place: 'wall', wallId: a.panel.wallId, side: a.panel.side });
    f.run('covering.setOrigin', p);
    const moved = elevationOrigins(f.model, id!).find((o) => o.panel.key === a.panel.key && o.key === a.key)!;
    expect(moved.at.x - a.at.x).toBeCloseTo(120);
    expect(moved.at.y - a.at.y).toBeCloseTo(-40);
    f.editor.undo();
    expect(f.model.rooms[roomId]!.coverings?.tileOrigins?.[a.key]).toBeUndefined();
  });

  it('strop je zrcadlený: tah nahoru ve výkresu posune počátek v rovině stropu dolů, křížek jde s myší', () => {
    const f = fixture();
    const { roomId } = testBath(f);
    const [id] = f.run('roomElevation.create', { roomId });
    const c = elevationOrigins(f.model, id!).find((o) => o.key === 'ceiling')!;
    const p = originParams(c, { x: 0, y: 100 });
    expect(p.place).toBe('ceiling');
    expect(p.offset.y).toBeCloseTo(-100);
    f.run('covering.setOrigin', p);
    const moved = elevationOrigins(f.model, id!).find((o) => o.key === 'ceiling')!;
    expect(moved.at.y - c.at.y).toBeCloseTo(100);
  });
});
