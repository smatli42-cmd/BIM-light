// Dotaz na ostění otvoru pro AI (etapa O1): které vrstvy stěny se do ostění zalomí, jak silné a hluboké jsou
// a jakou mají plochu; vedle toho platné nastavení otvoru (přepis, jinak typ).
import { fail } from '../commands/types.ts';
import { S } from '../commands/schema.ts';
import { insulationOverlaps, insulationReveals, revealWrapSetting } from '../opening/insulation-overlap.ts';
import { revealAreas } from '../reveal/area.ts';
import { defineQuery } from './types.ts';

const m2 = (mm2: number) => Math.round(mm2 / 100) / 10000;

export const openingRevealQuery = defineQuery<{ openingId: string }, unknown>({
  name: 'opening.reveal',
  label: 'Vrstvy v ostění otvoru',
  description:
    'Ostění otvoru: napojení vrstev vně a uvnitř (wall / none), přetažení zateplení přes rám a tloušťka zateplení ' +
    'v ostění (mm, po přepisech otvoru; insulationOverlap a insulationReveal na stranách, …Top nahoře) a vrstvy, které se do ostění zalomí: výškový pás (band) a pořadí vrstvy ve stěně, materiál, ' +
    'druh (finish = omítka / obklad, insulation = zateplení), strana, tloušťka na stranách (thickness) a nahoře (thicknessTop), hloubka k rámu a plocha (m², po ' +
    'hraně stavebního otvoru, i oblouk, ozub a šikmina). Mění opening.setReveal, windowType.update, wallType.updateLayer.',
  group: 'Okno',
  params: S.object({ openingId: S.id }, ['openingId']),
  run: (m, p) => {
    const o = m.openings[p.openingId] ?? fail('not-found', `Otvor ${p.openingId} neexistuje`);
    const [over, thick] = [insulationOverlaps(m, o), insulationReveals(m, o)];
    return {
      openingId: o.id,
      exterior: revealWrapSetting(m, o, 'exterior'),
      interior: revealWrapSetting(m, o, 'interior'),
      insulationOverlap: over.side,
      insulationOverlapTop: over.top,
      insulationReveal: thick.side,
      insulationRevealTop: thick.top,
      layers: revealAreas(m, o).map((x) => ({
        band: x.band,
        layer: x.layer,
        material: m.materials[x.materialId]?.name ?? '',
        kind: x.kind,
        side: x.side,
        thickness: x.thickness,
        thicknessTop: x.thicknessTop,
        depth: Math.round(x.depth * 10) / 10,
        area: m2(x.area),
      })),
    };
  },
});
