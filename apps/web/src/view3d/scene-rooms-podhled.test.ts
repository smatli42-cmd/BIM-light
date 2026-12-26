// Nález kontroly rozdílu podhledů (2026-12-26): malba ve 3D okně jde s výškou podhledu, i když se nic jiného nezmění.
import { buildSample, findSample, sequentialIds } from '@bim-light/core';
import { expect, it } from 'vitest';
import { Session } from '../session/session.ts';
import { firstView3d } from '../testing/scene-3d.ts';
import { RoomScene } from './scene-rooms.ts';

it('navrh-podhledy P2, revize: změna výšky podhledu přepočte povrchy místnosti ve 3D', () => {
  const e = new Session(buildSample(findSample('podhledy-rovne')!, sequentialIds()));
  const run = (name: string, p: object) => {
    const r = e.run(name, p);
    if (!r.ok) throw new Error(r.error.message);
  };
  const roomId = Object.values(e.model.rooms).find((r) => r.number === '1.02')!.id;
  run('covering.assign', { roomId, place: 'walls', typeId: 'cov-paint-white' });
  const ceiling = Object.values(e.model.ceilings).find(
    (c) => c.outline.kind === 'room' && c.outline.roomId === roomId,
  )!;
  const scene = new RoomScene();
  const top = () =>
    Math.max(
      ...scene
        .content(e.model, firstView3d(e.model), null, null)
        .sheets.flatMap((s) => [...s.positions].filter((_, i) => i % 3 === 2)),
    );
  const before = top();
  run('ceiling.update', { ceilingIds: [ceiling.id], clearHeight: 2400 });
  expect(before - top()).toBeCloseTo(250, 0);
});
