// Otopný žebřík (docs/navrh-zarizovaci-predmety.md kap. 4, etapa Z5): 450 × 1 500, spodek 500 nad podlahou. Dvě svislé
// trubky a příčky, mezi třetinami mezera na ručník; na konzolách 60 mm od stěny. Značka je z makety.
import { builtinItemTemplate } from '../../item-template/builtin.ts';
import { mmOf } from './sanitary-parts.ts';
import { block } from './shower-glass.ts';
import { num, rect, seg, type ItemTemplate } from './spec.ts';

/** Hloubka tělesa, šířka sběrné trubky, průměr a rozteč příček, odsazení konzoly od kraje (mm). */
const [DEEP, POST, RUNG, STEP, FIX] = [40, 35, 22, 45, 45];
/** Mezera na ručník navíc mezi třetinami příček a krajní příčka od konce trubky (mm). */
const [TOWEL, END] = [60, 30];

export const TOWEL_RADIATOR: ItemTemplate = {
  ...builtinItemTemplate(
    {
      ...{ id: 'towelRadiator', name: 'Žebřík otopný', markPrefix: 'OT', ifcPredefined: 'RADIATOR' },
      ...{ ifcClass: 'IfcSpaceHeater', function: 'fixture' },
      params: [
        mmOf('width', 'Šířka', 450, 300, 1000),
        mmOf('height', 'Výška', 1500, 600, 2000),
        mmOf('gap', 'Odstup od stěny', 60, 30, 150),
      ],
      derived: [
        { key: 'run', formula: `height - ${2 * END + RUNG + 2 * TOWEL}` },
        { key: 'rows', formula: `floor(run / ${STEP}) + 1` },
        { key: 'third', formula: 'ceil(rows / 3)' },
      ],
      roles: [{ key: 'body', label: 'těleso', material: 'sanitary-acrylic' }],
      parts: [
        {
          ...block('sloupek', 'Sběrná trubka', 'body', {
            ...{ x: 0, y: 'gap', z: 0, dx: POST, dy: DEEP, dz: 'height' },
          }),
          mirror: 'x',
        },
        {
          ...{ id: 'pricka', name: 'Příčka', role: 'body', shape: { kind: 'cylinder', axis: 'x' } },
          ...{
            x: POST - 5,
            y: `gap + ${(DEEP - RUNG) / 2}`,
            z: `${END} + i * run / (n - 1) + floor(i / third) * ${TOWEL}`,
          },
          ...{ dx: `width - ${2 * (POST - 5)}`, dy: RUNG, dz: RUNG, repeat: { count: 'rows' } },
        },
        {
          ...block('konzola', 'Konzola', 'body', {
            ...{ x: FIX - 10, y: 0, z: 'height * 0.12', dx: 20, dy: 'gap + 2', dz: 20 },
          }),
          ...{ mirror: 'x', repeat: { count: 2, dz: 'height * 0.74' } },
        },
      ],
    },
    {
      size: (p) => ({ width: num(p, 'width'), depth: num(p, 'gap') + DEEP, height: num(p, 'height') }),
      plan: (p) => {
        const [w, gap] = [num(p, 'width'), num(p, 'gap')];
        const body = rect(0, gap, w, DEEP, 'outline');
        const medium = [body, seg(FIX, 0, FIX, gap), seg(w - FIX, 0, w - FIX, gap)];
        return { coarse: [body], medium, fine: [...medium, seg(0, gap + DEEP / 2, w, gap + DEEP / 2)] };
      },
    },
  ),
  elevation: 500,
};
