// AI scénář: výšková kóta šipkou s odkazovou čarou (vzor uživatele 2026-11-30, detail skladby R1) jen JSON
// voláními nástrojů – řez stropem, cíle včetně hranice vrstev (levelDim.targets), vložení šipky na hranici,
// hodnota z modelu (levelDim.list), tažení ramene (levelDim.move rise / side), přepnutí na praporek, smazání.
import { describe, expect, it } from 'vitest';
import { must, room, start } from './scenario-helpers.ts';

interface Target {
  ref: { kind: string; elementId?: string; boundary?: number };
  z: number;
}
interface Row {
  id: string;
  text: string;
  marker: string;
  rise?: number;
  side?: string;
  at: number;
}

describe('AI scénář: výšková kóta šipkou na hranici vrstev', () => {
  it('strop ŽB 250: šipka na rozhraní omítky a ŽB, +2,750, rameno vlevo, zpět praporek, smazání', () => {
    const c = start();
    room(c);
    const rc = must(
      c.ai.call<{ id: string; name: string }[]>('slabType.list').find((t) => t.name === 'ŽB strop 250'),
    );
    const [slab] = c.ai.call<string[]>('slab.create', {
      storeyId: c.storeyId,
      typeId: rc.id,
      rect: { a: { x: 0, y: 0 }, b: { x: 6000, y: 4000 } },
      topOffset: 3000,
    });
    const [sec] = c.ai.call<string[]>('section.create', {
      start: { x: 3000, y: -2000 },
      end: { x: 3000, y: 6000 },
    });
    const layer = must(
      c.ai
        .call<Target[]>('levelDim.targets', { sectionId: sec })
        .find((t) => t.ref.kind === 'layer' && t.ref.elementId === slab),
    );
    expect(layer.z).toBe(2750);
    const [id] = c.ai.call<string[]>('levelDim.create', {
      sectionId: sec,
      ref: layer.ref,
      at: 2000,
      marker: 'arrow',
    });
    const row = () => must(c.ai.call<Row[]>('levelDim.list', { sectionId: sec }).find((d) => d.id === id));
    expect(row()).toMatchObject({ text: '+2,750', marker: 'arrow', rise: 4, side: 'right', at: 2000 });
    c.ai.call('levelDim.move', { levelDimId: id, rise: 8, side: 'left' });
    expect(row()).toMatchObject({ rise: 8, side: 'left', at: 2000 });
    c.ai.call('levelDim.update', { levelDimId: id, marker: 'flag' });
    expect(row().marker).toBe('flag');
    c.ai.call('levelDim.delete', { levelDimIds: [id] });
    expect(c.ai.call<unknown[]>('levelDim.list', { sectionId: sec })).toHaveLength(0);
  });
});
