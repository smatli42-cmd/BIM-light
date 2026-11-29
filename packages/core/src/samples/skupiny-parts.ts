// Díly scény skupin (skupiny-rozbor, schváleno 2026-11-29): pergola z desky a trámů jako skupina „Pergola P1“,
// její propojená kopie otočená o 30° a samostatná zrcadlená kopie (rozbor 13 – otočit / zrcadlit všechny druhy).
import type { SampleContext } from './types.ts';

export function pergola(c: SampleContext) {
  const slab = c.run('slab.create', {
    storeyId: c.storeyId,
    typeId: c.slabType('ŽB strop 250'),
    rect: { a: { x: 13000, y: 7000 }, b: { x: 16000, y: 9000 } },
    topOffset: 0,
  })[0];
  const beam = (y: number) =>
    c.run('beam.create', {
      storeyId: c.storeyId,
      role: 'beam',
      start: { x: 13000, y, z: 2600 },
      end: { x: 16000, y, z: 2600 },
    })[0];
  const [g] = c.run('group.create', { memberIds: [slab, beam(7100), beam(8900)], name: 'Pergola P1' });
  c.run('group.transform', {
    groupIds: [g],
    rotate: { center: { x: 13000, y: 7000 }, angleDeg: 30 },
    copy: true,
  });
  c.run('group.transform', {
    groupIds: [g],
    mirror: { a: { x: 17000, y: 0 }, b: { x: 17000, y: 1000 } },
    copy: true,
    linked: false,
  });
}
