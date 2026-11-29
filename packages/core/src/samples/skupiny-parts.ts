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

/**
 * Rozbor 8, 16, 17: třetí vazba má vyloučený pásek (Obnovit v info boxu), „Kout K1“ je i na podlaží 2.NP
 * (propojená kopie na podlaží) a projekt má výkaz skupin.
 */
export function groupExtras(c: SampleContext) {
  const vazby = Object.values(c.model.groups).filter(
    (g) => c.model.groupTypes[g.typeId]?.name === 'Plná vazba V1',
  );
  const last = vazby.at(-1);
  const brace = last?.memberIds.find((id) => {
    const el = c.model.elements[id];
    return el?.category === 'beam' && el.role === 'brace';
  });
  if (last && brace) c.run('group.exclude', { groupId: last.id, memberIds: [brace] });
  const kout = Object.values(c.model.groups).find((g) => c.model.groupTypes[g.typeId]?.name === 'Kout K1');
  const [s2] = c.run('storey.create', { name: '2.NP', elevation: 6000, height: 3000 });
  if (kout) c.run('group.copyToStoreys', { groupId: kout.id, storeyIds: [s2] });
  c.run('schedule.create', { name: 'Výkaz skupin', source: 'groups' });
}
