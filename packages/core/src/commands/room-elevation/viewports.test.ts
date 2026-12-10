import { describe, expect, it } from 'vitest';
import { roomElevationViewports } from '../../room-elevation/draw.ts';
import { elevationOrigins } from '../../room-elevation/origins.ts';
import { testBath } from '../../room-elevation/test-room.ts';
import { fixture } from '../../testing/fixture.ts';
import { roomElevationMoveViewport } from './viewports.ts';

function setup() {
  const f = fixture();
  const bath = testBath(f);
  const [id] = f.run('roomElevation.create', { roomId: bath.roomId });
  return { f, id: id as string };
}
const boxes = (f: ReturnType<typeof fixture>, id: string) =>
  Object.fromEntries(roomElevationViewports(f.model, id).map((v) => [v.key, v.box]));

describe('fronta PR1210-2: výřezy výkresu obkladu jdou posunout', () => {
  it('fronta PR1210-2 / 1: výřezy jsou pohledy stěn, podlaha, strop, legenda a orientační půdorys', () => {
    const { f, id } = setup();
    const v = roomElevationViewports(f.model, id);
    expect(v.filter((x) => x.kind === 'panel').map((x) => x.label)).toEqual([
      'Pohled A',
      'Pohled B',
      'Pohled C',
      'Pohled D',
      'Podlaha',
      'Strop',
    ]);
    expect(v.map((x) => x.key)).toEqual(expect.arrayContaining(['legend', 'plan']));
  });

  it('fronta PR1210-2 / 2 (základ 25): posun přesune jen jeden výřez, ostatní stojí; posuny se sčítají', () => {
    const { f, id } = setup();
    const before = boxes(f, id);
    const key = roomElevationViewports(f.model, id)[1]?.key as string;
    f.run('roomElevation.moveViewport', { roomElevationId: id, key, by: { x: 500, y: -2000 } });
    f.run('roomElevation.moveViewport', { roomElevationId: id, key, by: { x: 500, y: 0 } });
    const after = boxes(f, id);
    for (const [k, b] of Object.entries(before)) {
      const d = k === key ? { x: 1000, y: -2000 } : { x: 0, y: 0 };
      expect(after[k]?.x0).toBeCloseTo(b.x0 + d.x);
      expect(after[k]?.y1).toBeCloseTo(b.y1 + d.y);
      expect(after[k]?.y0).toBeCloseTo(b.y0 + d.y);
      expect(after[k]?.x1).toBeCloseTo(b.x1 + d.x);
    }
    expect(f.model.roomElevations[id]?.offsets).toEqual({ [key]: { x: 1000, y: -2000 } });
  });

  it('fronta PR1210-2 / 3: úchyty počátku spárořezu jdou s posunutým pohledem', () => {
    const { f, id } = setup();
    const v = roomElevationViewports(f.model, id)[0];
    const at = elevationOrigins(f.model, id).find((o) => o.panel.key === v?.key)?.at;
    f.run('roomElevation.moveViewport', { roomElevationId: id, key: v?.key, by: { x: 0, y: 3000 } });
    const moved = elevationOrigins(f.model, id).find((o) => o.panel.key === v?.key)?.at;
    expect(at).toBeDefined();
    expect(moved?.y).toBeCloseTo((at?.y ?? 0) + 3000);
  });

  it('fronta PR1210-2 / 4: Rozmístit znovu automaticky vrátí výchozí rozmístění; neznámý výřez je chyba', () => {
    const { f, id } = setup();
    const before = boxes(f, id);
    f.run('roomElevation.moveViewport', { roomElevationId: id, key: 'plan', by: { x: -800, y: 0 } });
    f.run('roomElevation.moveViewport', { roomElevationId: id, key: 'legend', by: { x: 0, y: -900 } });
    f.run('roomElevation.resetLayout', { roomElevationId: id });
    expect(boxes(f, id)).toEqual(before);
    expect(f.model.roomElevations[id]?.offsets).toBeUndefined();
    expect(() => f.run('roomElevation.resetLayout', { roomElevationId: id })).toThrow(/automaticky/);
    expect(() =>
      f.run('roomElevation.moveViewport', { roomElevationId: id, key: 'nic', by: { x: 1, y: 0 } }),
    ).toThrow(/výřez/);
  });

  it('kontrola rozdílu PR1210-2: uložený posun výřezu, který ve kresbě chybí, jde vrátit (ne jen resetLayout)', () => {
    const { f, id } = setup();
    const e = f.model.roomElevations[id]!;
    const m = { ...f.model, roomElevations: { [id]: { ...e, offsets: { ghost: { x: 5, y: 0 } } } } };
    const ctx = { newId: () => 'x' } as unknown as Parameters<typeof roomElevationMoveViewport.run>[2];
    const r = roomElevationMoveViewport.run(
      m,
      { roomElevationId: id, key: 'ghost', by: { x: -5, y: 0 } },
      ctx,
    );
    expect(r.model.roomElevations[id]?.offsets).toBeUndefined();
  });
});
