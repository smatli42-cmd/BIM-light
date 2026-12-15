// Dotaz pro AI (ED2b): hladiny 2D kresby = skupiny anotací s vlastnostmi čáry (tloušťka v mm, barva, typ)
// a počtem položek kresby – AI vidí totéž, co panel Hladiny v okně Editoru 2D.
import { S } from '../commands/schema.ts';
import type { Model } from '../model/types.ts';
import { penWidth } from './blocks.ts';
import { defineQuery } from './types.ts';

export const annotationLayerList = defineQuery<Record<string, never>, unknown>({
  name: 'annotationLayer.list',
  label: 'Hladiny 2D kresby',
  description:
    'Hladiny 2D kresby (skupiny anotací): id, name, line (pen, widthMm, color, lineType – chybí = podle ' +
    'stylu) a drafts (počet položek kresby). Zápis: annotationLayer.create / rename / setLine; kresbu na ' +
    'hladinu draft.create / draft.update › annotationLayerId, „Dle hladiny“ = pen / color / lineType null.',
  group: 'Kresba 2D',
  params: S.object({}, []),
  run: (m: Model) => {
    const count = new Map<string, number>();
    for (const d of Object.values(m.drafts ?? {}))
      count.set(d.annotationLayerId, (count.get(d.annotationLayerId) ?? 0) + 1);
    return {
      layers: Object.values(m.display.layers)
        .filter((l) => l.kind === 'annotation')
        .map((l) => ({
          id: l.id,
          name: l.name,
          line: { ...l.line, ...(l.line?.pen !== undefined && { widthMm: penWidth(m, l.line.pen) }) },
          drafts: count.get(l.id) ?? 0,
        })),
    };
  },
});
