import { describe, expect, it, vi } from 'vitest';
import { fixture } from '../testing/fixture.ts';
import { drawRoomElevation } from './draw.ts';
import { testBath } from './test-room.ts';

vi.mock('../covering/tiles.ts', async (orig) => ({
  ...(await orig<typeof import('../covering/tiles.ts')>()),
  roomTiling: () => {
    throw new Error('vadný spárořez');
  },
}));

describe('rozhodnuti-bim-light / základ 35 odolnost: výkres obkladu', () => {
  it('chyba ve výpočtu panelů nespadne kresbu, ohlásí se ve skipped', () => {
    const f = fixture();
    const { roomId } = testBath(f);
    const [id] = f.run('roomElevation.create', { roomId });
    const d = drawRoomElevation(f.model, id as string);
    expect((d.skipped ?? []).map((s) => s.reason).join()).toContain('vadný spárořez');
    expect(f.editor.query('roomElevation.list', {}).ok).toBe(true);
  });
});
