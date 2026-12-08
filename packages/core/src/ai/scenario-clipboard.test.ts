// AI scénář: kopie mezi projekty (docs/STAV-kopie-mezi-projekty.md) – schodiště a místnost ze zkušebního
// projektu do jiného jen voláními JSON: clipboard.pack → clipboard.inspect → clipboard.paste. Oba klienti mají
// stejnou řadu id (jako kopie souboru) – vložení musí dát nová id.
import { describe, expect, it } from 'vitest';
import { must, room, start } from './scenario-helpers.ts';

interface Row {
  id: string;
}
interface Use {
  part: string;
  action: string;
  as: string;
}

describe('AI scénář: kopie mezi projekty', () => {
  it('kopie mezi projekty 2–4: schodiště se zábradlím a místnost přejdou do jiného projektu, typy se napárují', () => {
    const a = start();
    const walls = room(a);
    a.ai.call('room.create', { storeyId: a.storeyId, point: { x: 3000, y: 2000 } });
    const [stair] = a.ai.call<string[]>('stair.createPreset', {
      storeyId: a.storeyId,
      shape: 'straight',
      origin: { x: 1000, y: 500 },
      width: 1000,
      railings: 'left',
    });
    const rooms = a.ai.call<Row[]>('room.list');
    const pkg = a.ai.call<{ base: { x: number; y: number } }>('clipboard.pack', {
      ids: [...walls, must(stair), must(rooms[0]).id],
    });

    const b = start();
    const info = b.ai.call<{ items: Record<string, number>; definitions: Use[] }>('clipboard.inspect', {
      package: pkg,
    });
    expect(info.items['Schodiště']).toBe(1);
    expect(info.definitions.find((u) => u.part === 'wallTypes')).toMatchObject({ action: 'reuse' });
    const made = b.ai.call<string[]>('clipboard.paste', {
      package: pkg,
      storeyId: b.storeyId,
      point: { x: pkg.base.x + 10000, y: pkg.base.y },
    });
    expect(made).not.toContain(stair);
    expect(b.ai.call<Row[]>('stair.list')).toHaveLength(1);
    expect(b.ai.call<Row[]>('room.list')).toHaveLength(1);
    expect(b.ai.call<Row[]>('wall.list')).toHaveLength(4);

    // Okno bez stěny: balíček se odmítne s vysvětlením.
    const [win] = a.ai.call<string[]>('window.place', {
      wallId: walls[0],
      template: 'okno-2k',
      offset: 1000,
    });
    const bad = a.ai.raw('clipboard.pack', { ids: [win] });
    expect(bad.error?.message).toMatch(/jen se stěnou/);
  });
});
