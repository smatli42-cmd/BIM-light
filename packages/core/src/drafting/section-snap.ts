// Hrany 2D kresby řezu pro přichytávání v okně řezu (základ 20): úsečky a oblouky rozložené na krátké hrany,
// rohy = konce a vrcholy, středy hran, kolmo; popisek „čára“. Formát jako hrany prvků řezu (section/snap.ts).
import { tessellate } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import type { SectionSnapEdge } from '../section/snap.ts';
import { ownedBy } from './draw.ts';
import { shapeSegments } from './path.ts';

export function sectionDraftEdges(model: Model, sectionId: Id, exclude?: ReadonlySet<Id>): SectionSnapEdge[] {
  const owner = { kind: 'section' as const, sectionId };
  return Object.values(model.drafts ?? {})
    .filter((d) => ownedBy(d, owner) && !exclude?.has(d.id))
    .flatMap((d) =>
      shapeSegments(d.shape).flatMap((seg) => {
        const pts = tessellate(seg);
        return pts
          .slice(1)
          .map((b, i) => ({ a: pts[i] as SectionSnapEdge['a'], b, label: 'čára', ownerId: d.id }));
      }),
    );
}
