// fronta-nalezu-2 PM5-13: příkazy lamel přijmou id sady i jako slatsId (agent ho zkusil a dočasně nechal
// v modelu dvě sady lamel); bez obou řekne, co chybí.
import { describe, expect, it } from 'vitest';
import type { Cabinet } from '../../cabinet/types.ts';
import { vec } from '../../geometry/index.ts';
import { fixture } from '../../testing/fixture.ts';

function withSlats() {
  const f = fixture();
  const [id] = f.run('cabinet.create', {
    storeyId: f.storeyId,
    point: vec(0, 0),
    doors: 1,
    ...{ width: 600, height: 720, depth: 560 },
  });
  const cabinetId = id as string;
  const c = () => f.model.cabinets[cabinetId] as Cabinet;
  const door = c().boards.find((b) => b.role === 'door')!;
  f.run('cabinet.addSlats', {
    cabinetId,
    host: { kind: 'board', id: door.id, face: 'front' },
    backing: null,
  });
  return { f, cabinetId, c, slatsId: c().slatClads![0]!.id };
}

describe('fronta-nalezu-2 PM5-13: alias slatsId u lamel', () => {
  it('fronta-nalezu-2 PM5-13: cabinet.setSlats a deleteSlats přijmou slatsId místo id', () => {
    const { f, cabinetId, c, slatsId } = withSlats();
    f.run('cabinet.setSlats', { cabinetId, slatsId, name: 'Lamely čela' });
    expect(c().slatClads![0]!.name).toBe('Lamely čela');
    f.run('cabinet.deleteSlats', { cabinetId, slatsId });
    expect(c().slatClads ?? []).toHaveLength(0);
  });

  it('fronta-nalezu-2 PM5-13: bez id i slatsId chyba řekne, co zadat', () => {
    const { f, cabinetId } = withSlats();
    expect(() => f.run('cabinet.deleteSlats', { cabinetId })).toThrow(/id \(nebo slatsId\)/);
  });
});
