// AI scénář odkazové čáry popisky místnosti (pokyn uživatele 2026-11-30): malé WC, razítko vedle (čára se
// zapne sama), lom, posun konce, zakončení šipkou, hromadné skrytí ve stylu – jen JSON voláními nástrojů.
import { describe, expect, it } from 'vitest';
import { must, start } from './scenario-helpers.ts';

interface Row {
  id: string;
  stampInside: boolean;
  leader: null | {
    elbows: { x: number; y: number }[];
    endAttached: boolean;
    endInside: boolean;
    endMark: string;
    points: { x: number; y: number }[];
  };
}

describe('AI scénář: odkazová čára popisky místnosti', () => {
  it('pokyn uživatele 2026-11-30 / popiska místnosti: razítko vedle malé místnosti, lomená čára', () => {
    const c = start();
    const points = [
      { x: 0, y: 0 },
      { x: 0, y: 1500 },
      { x: 1200, y: 1500 },
      { x: 1200, y: 0 },
    ];
    c.ai.call('wall.chain', { storeyId: c.storeyId, typeId: c.typeId, points, closed: true });
    const [wc] = c.ai.call<string[]>('room.create', {
      storeyId: c.storeyId,
      point: { x: 600, y: 750 },
      name: 'WC',
    });
    const id = must(wc);
    const row = () =>
      must(c.ai.call<Row[]>('room.tagLeaders', { viewId: c.viewId }).find((r) => r.id === id));
    expect(row().leader).toBeNull();
    c.ai.call('room.update', { roomId: id, stampAt: { x: 3000, y: 2500 } });
    expect(row()).toMatchObject({
      stampInside: false,
      leader: { endAttached: true, endInside: true, endMark: 'dot' },
    });
    c.ai.call('room.addTagLeaderElbow', { roomId: id, segment: 0, point: { x: 1800, y: 2500 } });
    c.ai.call('room.moveTagLeaderPoint', { roomId: id, index: 1, point: { x: 500, y: 600 } });
    c.ai.call('room.setTagLeader', { roomIds: [id], endMark: 'arrow' });
    const l = must(row().leader ?? undefined);
    expect(l.points).toHaveLength(3);
    expect(l).toMatchObject({ endAttached: false, endInside: true, endMark: 'arrow' });
    // Hromadně skrýt ve stylu Projekt (data zůstanou).
    const info = c.ai.call<{ styles: { id: string; name: string }[] }>('project.info');
    const project = must(info.styles.find((s) => s.name === 'Projekt'));
    c.ai.call('style.setParts', { styleId: project.id, parts: { 'room.tagLeader': false } });
    const parts = c.ai.call<{ key: string; visible: boolean }[]>('style.parts', { styleId: project.id });
    expect(must(parts.find((p) => p.key === 'room.tagLeader')).visible).toBe(false);
    expect(row().leader?.elbows).toHaveLength(1);
  });
});
