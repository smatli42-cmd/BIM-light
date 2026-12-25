// Scéna „Základy: zkosený tvar“ (návrh základů, tvar části, 3.8 a kap. 5): obvod na zkosených pasech s bedněním,
// střední zeď na obdélníkovém pasu, odskok, prostup, izolace, zemnicí pásek a zkosené patky pergoly. Data vymyšlená.
import type { Id } from '../ids/index.ts';
import { drawnHouse } from './scenes-zaklady-vykres.ts';
import { pergola } from './scenes-zaklady.ts';
import type { Sample, SampleContext } from './types.ts';

/** Zkosený pas z knihovny s izolací a páskem podle typu, na kterém dům stojí. */
function taperedStrip(c: SampleContext, like: Id): Id {
  const from = c.model.footingTypes[like];
  const [typeId = ''] = c.run('footingType.create', { from: 'strip-800-taper' });
  c.run('footingType.update', {
    ...{ typeId, earthStrip: {} },
    cover: (from?.cover ?? []).map(({ materialId, thickness }) => ({ materialId, thickness })),
  });
  return typeId;
}

/** Patky pergoly zkosené: 700 × 700 dole, 300 × 300 nahoře, svislá část 300 a zkosení 500. */
function taperedPads(c: SampleContext): void {
  pergola(c);
  const pad = Object.values(c.model.footingTypes).find((t) => t.shape === 'pad');
  const part = pad?.parts[0];
  if (!pad || !part) return;
  c.run('footingType.update', {
    typeId: pad.id,
    name: 'Patka zkosená 700',
    parts: [
      {
        ...{ ...part, profile: 'taper', height: 800, taperHeight: 500 },
        ...{ width: { fixed: 700 }, topWidth: { fixed: 300 } },
      },
    ],
  });
}

export const FOUNDATION_TAPER: Sample = {
  key: 'zaklady-zkosene',
  title: 'Základy: zkosené pasy a patky',
  description:
    'Dům se zkosenými pasy pod obvodem a zkosenými patkami pergoly. Obsah › Pohledy › Základy: vyber obvodový pas ' +
    'a na kartě Typ otevři Editor typů – šířku dole i nahoře, svislou část a zkosení přepíšeš v poli i v kótě. ' +
    'Řez A ukazuje pas s izolací, ve 3D zvol Jen základy. Severní a východní pas mají odskok, západní prostup.',
  kind: 'scena',
  date: '2026-12-25',
  build(c) {
    const h = drawnHouse(c);
    const typeId = taperedStrip(c, c.model.footings[h.north]?.typeId ?? '');
    c.run('footing.setType', { footingIds: [h.north, h.east, h.south, h.west], typeId });
    taperedPads(c);
    // Severovýchodní roh je o tvárnici níž: severní pas k němu klesá, východní z něj stoupá.
    c.run('footing.addStep', { footingId: h.north, at: 6500, drop: 250 });
    c.run('footing.update', { footingIds: [h.east], bottom: -1550 });
    c.run('footing.addStep', { footingId: h.east, at: 2400, drop: -250 });
    c.run('footing.addOpening', {
      ...{ footingId: h.west, at: 7065, width: 300, height: 150, bottom: -700 },
      name: 'voda, elektro',
    });
    const style = Object.values(c.model.display.styles).find((s) => s.name === 'Projekt');
    c.run('section.create', {
      ...{ start: { x: -1500, y: 2000 }, end: { x: 12300, y: 2000 }, scale: 20 },
      ...(style && { styleId: style.id }),
    });
    c.run('schedule.create', { source: 'footings', name: 'Výkaz základů' });
  },
};
