// Dotaz pro AI: orientační tepelná technika typu stěny, desky nebo střechy – stejný výpočet jako sekce „Tepelná
// technika“ v Editoru typů.
import { fail } from '../commands/types.ts';
import { S } from '../commands/schema.ts';
import { thermalOf, thermalPlaceOf, typeLayers } from '../composition/thermal.ts';
import { defineQuery } from './types.ts';

const round = (v: number, n: number) => Math.round(v * 10 ** n) / 10 ** n;

export const typeThermal = defineQuery<{ typeId: string; bandIndex?: number }, unknown>({
  name: 'type.thermal',
  label: 'Tepelná technika typu',
  description:
    'Orientační součinitel prostupu tepla U [W/(m²·K)] typu stěny, desky nebo střechy ze skladby a λ materiálů, ' +
    'bez tepelných mostů: odpory při přestupu rsi a rse, odpor r každé vrstvy (pořadí dat, null = nezapočtená), ' +
    'missing = názvy materiálů, kterým chybí λ (skutečné U je pak nižší), mass = plošná hmotnost [kg/m²]. ' +
    'bandIndex = výškový pás stěny (0 = spodní), bez něj horní.',
  group: 'Skladba',
  params: S.object({ typeId: S.id, bandIndex: { type: 'integer', minimum: 0 } }, ['typeId']),
  run(m, p) {
    const place = thermalPlaceOf(m, p.typeId) ?? fail('not-found', `Typ ${p.typeId} neexistuje`);
    const t = thermalOf(typeLayers(m, p.typeId, p.bandIndex), m.materials, place);
    const nameOf = (i: number) => m.materials[t.layers[i]?.materialId ?? '']?.name ?? '?';
    return {
      place,
      u: t.u === null ? null : round(t.u, 3),
      rsi: t.rsi,
      rse: t.rse,
      rTotal: round(t.rTotal, 3),
      layers: t.layers.map((l, i) => ({
        material: nameOf(i),
        thickness: l.thickness,
        lambda: l.lambda,
        r: l.r === null ? null : round(l.r, 3),
        ventilated: l.ventilated,
      })),
      missing: t.missing.map(nameOf),
      mass: t.mass === null ? null : round(t.mass, 1),
    };
  },
});
