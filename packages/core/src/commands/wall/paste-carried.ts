// Schéma toho, co stěna ze schránky nese navíc k tvaru (carried.ts): neúplné oplechování, neznámá vlastnost
// ani cizí pole se do modelu nepustí.
import { MAX_COPING_OVERHANG, MAX_COPING_SLOPE } from '../../parapet/types.ts';
import { EFFECT_SCHEMA } from '../../style/package-schema.ts';
import { TYPE_PROPERTIES_SCHEMA } from '../../wall-props/params.ts';
import { S, type JsonSchema } from '../schema.ts';

const overhang = (what: string) => S.number(what, { minimum: 0, maximum: MAX_COPING_OVERHANG });
const roofLink = (description: string): JsonSchema => ({
  ...S.object({ roofId: S.id, offset: S.number('odsazení od líce střechy (mm)') }, ['roofId', 'offset']),
  description,
});
const FACE = S.object(
  { appearanceId: S.id, origin: S.point, angle: S.number('natočení vzoru navíc (°)') },
  [],
);

export const CARRIED_PROPS: Record<string, JsonSchema> = {
  properties: { ...TYPE_PROPERTIES_SCHEMA, description: 'přepisy vlastností stěny' },
  graphicOverride: { ...EFFECT_SCHEMA, description: 'přepis grafiky ve všech pohledech' },
  surfaces: { ...S.object({ ref: FACE, opp: FACE }, []), description: 'přepisy líců (přetření, vzor)' },
  coping: S.object(
    {
      materialId: S.id,
      outside: overhang('přesah za vnější líc (mm)'),
      inside: overhang('přesah za vnitřní líc (mm)'),
      slope: S.number('spád koruny (°)', { minimum: 0, maximum: MAX_COPING_SLOPE }),
    },
    ['materialId', 'outside', 'inside', 'slope'],
  ),
  roofAttach: roofLink('vršek připojený ke střeše'),
  roofBase: roofLink('spodek připojený ke střeše'),
  plateDetail: {
    ...S.object(
      {
        core: S.enumOf(['slope'], 'nosná vrstva ke sklonu'),
        outer: S.enumOf(['rafters'], 'vrstvy vně nosné pod krokve'),
        fill: { type: 'boolean', enum: [false], description: 'bez výplně kolem pozednice' },
      },
      [],
    ),
    description: 'detail zdi pod pozednicí',
  },
  ringBeam: {
    ...S.object({ height: S.number('výška věnce (mm)', { minimum: 50, maximum: 2000 }), materialId: S.id }, [
      'height',
    ]),
    description: 'věnec na vršku zdi',
  },
  front: {
    ...S.object(
      {
        wallId: S.id,
        face: S.enumOf(['ref', 'opp'], 'líc stěny'),
        attic: { type: 'boolean', description: 'postavil ji podhled v podkroví' },
      },
      ['wallId', 'face'],
    ),
    description: 'předstěna: líc stěny za ní',
  },
};
