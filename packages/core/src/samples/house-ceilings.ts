// Podhledy ukázkového domu (návrh podhledů P1): koupelna v 1.NP se sádrokartonem do vlhka, světlá výška 2 500.
import type { SampleContext } from './types.ts';

export function houseCeilings(c: SampleContext): void {
  const room = Object.values(c.model.rooms).find((r) => r.name === 'Koupelna');
  if (room) c.run('ceiling.create', { roomId: room.id, clearHeight: 2500, typeId: 'po2' });
}
