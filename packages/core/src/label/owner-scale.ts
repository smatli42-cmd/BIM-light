// Měřítko výkresu, na kterém popiska leží (dotazy pro AI): řez a pohled své, půdorys podle prvního pohledu podlaží.
import type { DraftOwner } from '../drafting/types.ts';
import type { Model } from '../model/types.ts';

export function ownerScale(m: Model, o: DraftOwner): number {
  if (o.kind === 'section') return m.sections[o.sectionId]?.scale ?? 1;
  if (o.kind !== 'storey') return 1;
  return Object.values(m.views).find((v) => v.storeyId === o.storeyId)?.scale ?? 1;
}
