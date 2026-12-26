// Základ bez výšky (nález VO2612-1): horní líc není nad základovou spárou, typicky pod příliš tlustou deskou. Nemá
// tělo, takže chybí v kresbě, 3D, výkazu i IFC – kontrola to musí říct. Geometrii nemění.
import type { CheckIssue } from '../check/walls.ts';
import { pointAt } from '../geometry/index.ts';
import { soleOf, type FootingSolved } from './foundation.ts';

/** Ani nejhlubší úsek pasu s odskoky nemá kladnou výšku. */
export const isFlat = (s: FootingSolved): boolean => s.range.top <= soleOf(s).low;

function reason(s: FootingSolved): string {
  const top = Math.round(s.range.top - s.floor);
  const sole = Math.round(soleOf(s).low - s.floor);
  if (s.values.top.at === 'slab' && !s.range.noSlab && top < 0 && sole <= 0)
    return (
      `deska nad ním je tak tlustá, že horní líc pod deskou je ${-top} mm pod podlahou, ` +
      `základová spára jen ${-sole} mm. Chybí v kresbě, 3D, výkazu i IFC. ` +
      'Prohlub spáru, nebo ztenči skladbu desky.'
    );
  return (
    `horní líc je ${top} mm a základová spára ${sole} mm od podlahy, spára musí být níž. ` +
    'Chybí v kresbě, 3D, výkazu i IFC. Uprav výšky základu.'
  );
}

export const flatFooting = (s: FootingSolved, name: string): CheckIssue => ({
  kind: 'footingFlat',
  wallIds: [s.footing.id],
  at: s.pad?.at ?? pointAt(s.axis, 0.5),
  message: `${name} nemá výšku: ${reason(s)}`,
});
