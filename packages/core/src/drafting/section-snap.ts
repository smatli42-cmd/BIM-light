// Hrany 2D kresby řezu pro přichytávání v okně řezu (základ 20): úsečky a oblouky rozložené na krátké hrany,
// rohy = konce a vrcholy, středy hran, kolmo; popisek „čára“. Formát jako hrany prvků řezu (section/snap.ts).
import { tessellate } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import type { SectionSnapEdge } from '../section/snap.ts';
import { ownedBy } from './draw.ts';
import { shapeSegments } from './path.ts';
import type { DraftOwner } from './types.ts';

export function sectionDraftEdges(model: Model, sectionId: Id, exclude?: ReadonlySet<Id>): SectionSnapEdge[] {
  return draftEdges(model, { kind: 'section', sectionId }, exclude);
}

/** Hrany 2D kresby vlastníka (řez, výkres, razítko) pro přichytávání. */
export function draftEdges(model: Model, owner: DraftOwner, exclude?: ReadonlySet<Id>): SectionSnapEdge[] {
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
