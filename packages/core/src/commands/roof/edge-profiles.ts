// Čelní prkno a okapní žlab typu střechy (STAV-strechy P3, akceptační list 5–7; Revit *Fascia* / *Gutter*):
// profil po okapu (prkno i po štítu). Tělesa počítá roof-edge/profiles.ts, délky dotaz roof.edges.
import type { Id } from '../../ids/index.ts';
import type { Model } from '../../model/types.ts';
import { GUTTER_SIZES, type Fascia, type Gutter } from '../../roof/types.ts';
import { S, type JsonSchema } from '../schema.ts';
import { defineCommand, fail } from '../types.ts';
import { roofTypeOf } from './shared.ts';

const nullable = (schema: JsonSchema, description: string): JsonSchema => ({
  oneOf: [schema, { type: 'null' }],
  description,
});

const FASCIA = nullable(
  S.object(
    {
      materialId: S.id,
      thickness: S.number('tloušťka prkna (mm)', { minimum: 1 }),
      height: S.number('výška prkna (mm)', { minimum: 1 }),
      edges: S.enumOf(['eave', 'eave-gable'], 'eave = jen okap, eave-gable = okap i štít'),
    },
    [],
  ),
  'čelní prkno; null = bez prkna',
);

const GUTTER = nullable(
  S.object(
    {
      materialId: S.id,
      shape: S.enumOf(['half', 'box'], 'half = půlkruhový, box = hranatý'),
      size: { type: 'number', enum: [...GUTTER_SIZES], description: 'velikost žlabu (mm)' },
    },
    [],
  ),
  'okapní žlab; null = bez žlabu',
);

const named = (m: Model, name: string) => Object.values(m.materials).find((x) => x.name === name)?.id;
const metal = (m: Model) =>
  named(m, 'Krytina plechová') ?? Object.values(m.materials).find((x) => x.category === 'Kov')?.id;

function fasciaOf(m: Model, input: Partial<Fascia> | null | undefined, old: Fascia | null) {
  if (input === undefined) return old;
  if (input === null) return null;
  const f: Fascia = {
    materialId: input.materialId ?? old?.materialId ?? named(m, 'Dřevo') ?? '',
    thickness: input.thickness ?? old?.thickness ?? 24,
    height: input.height ?? old?.height ?? 200,
    edges: input.edges ?? old?.edges ?? 'eave',
  };
  if (!m.materials[f.materialId]) fail('invalid', 'Materiál čelního prkna neexistuje');
  if (!(f.thickness > 0 && f.height > 0)) fail('invalid', 'Rozměry čelního prkna musí být kladné');
  return f;
}

function gutterOf(m: Model, input: Partial<Gutter> | null | undefined, old: Gutter | null) {
  if (input === undefined) return old;
  if (input === null) return null;
  const g: Gutter = {
    materialId: input.materialId ?? old?.materialId ?? metal(m) ?? named(m, 'Dřevo') ?? '',
    shape: input.shape ?? old?.shape ?? 'half',
    size: input.size ?? old?.size ?? 125,
  };
  if (!m.materials[g.materialId]) fail('invalid', 'Materiál žlabu neexistuje');
  if (!GUTTER_SIZES.includes(g.size)) fail('invalid', `Velikost žlabu jen ${GUTTER_SIZES.join(' / ')} mm`);
  return g;
}

export const roofTypeSetEdgeProfiles = defineCommand<{
  typeId: Id;
  fascia?: Partial<Fascia> | null;
  gutter?: Partial<Gutter> | null;
}>({
  name: 'roofType.setEdgeProfiles',
  label: 'Čelní prkno a žlab typu střechy',
  description:
    'Nastaví profily po hraně střechy (jako Revit Fascia / Gutter): fascia = čelní prkno (materialId, ' +
    'thickness a height v mm, edges eave = jen okap / eave-gable = okap i štít; výchozí Dřevo 24 × 200), ' +
    'gutter = okapní žlab po okapu (materialId, shape half = půlkruhový / box = hranatý, size 100 / 125 / ' +
    '150 mm; výchozí plech, půlkruhový 125). null = bez profilu, vynechané pole beze změny. Délky ukáže ' +
    'dotaz roof.edges.',
  group: 'Typ střechy',
  params: S.object({ typeId: S.id, fascia: FASCIA, gutter: GUTTER }, ['typeId']),
  run(model, p) {
    const t = roofTypeOf(model, p.typeId);
    const old = t.edgeProfiles ?? { fascia: null, gutter: null };
    const edgeProfiles = {
      fascia: fasciaOf(model, p.fascia, old.fascia),
      gutter: gutterOf(model, p.gutter, old.gutter),
    };
    return { model: { ...model, roofTypes: { ...model.roofTypes, [t.id]: { ...t, edgeProfiles } } } };
  },
});
