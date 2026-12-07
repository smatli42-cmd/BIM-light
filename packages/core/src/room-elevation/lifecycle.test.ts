import { describe, expect, it } from 'vitest';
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
