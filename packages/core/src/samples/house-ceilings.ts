// Podhledy ukázkového domu: koupelna v 1.NP se sádrokartonem do vlhka, světlá výška 2 500, a tři bodovky (návrh podhledů P1, P7),
// kuchyň s kazetami 600 × 600 od středu místo dřívějšího kazetového povrchu stropu (P9).
import type { SampleContext } from './types.ts';

export function houseCeilings(c: SampleContext): void {
  const named = (name: string) => Object.values(c.model.rooms).find((r) => r.name === name);
  const room = named('Koupelna');
  if (!room) return;
  c.run('ceiling.create', { roomId: room.id, clearHeight: 2500, typeId: 'po2' });
  // Bodovky na ose koupelny (zařízení v podhledu, P7).
  c.run('ceiling.arrayFixtures', { storeyId: room.storeyId, point: room.seed, count: 3 });
  const kitchen = named('Kuchyně');
  if (kitchen) c.run('ceiling.create', { roomId: kitchen.id, clearHeight: 2450, typeId: 'po5' });
}
