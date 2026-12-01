// Příkazy přesahu střechy jen z části skladby (pokyn uživatele 2026-12-01, návrh P1 + P2): u vrstvy skladby
// „V přesahu“ pokračuje / končí u stěny (bez hodnoty podle polohy vůči krokvím), u typu střechy odsazení
// hranice přesahu a podbití okapu a štítu. Geometrie se počítá z modelu (roof-overhang/).
import type { Id } from '../../ids/index.ts';
import type { Model } from '../../model/types.ts';
import { SOFFIT_PLACEMENTS, type RoofOverhang, type Soffit } from '../../roof/types.ts';
import { LAYER_OVERHANGS, type LayerOverhang } from '../../wall-type/types.ts';
import { putCompositionLayers } from '../composition/type-layers.ts';
import { S, type JsonSchema } from '../schema.ts';
import { defineCommand, fail } from '../types.ts';
import { roofTypeOf } from './shared.ts';

const GROUP = 'Typ střechy';

const SOFFIT: JsonSchema = {
  oneOf: [
    S.object(
      {
        materialId: S.id,
        thickness: S.number('tloušťka podbití (mm)'),
        placement: S.enumOf(SOFFIT_PLACEMENTS, 'parallel = rovnoběžně s krokvemi, horizontal = vodorovně'),
      },
      [],
    ),
    { type: 'null' },
  ],
  description: 'podbití; null = bez podbití',
};

type SoffitInput = Partial<Soffit> | null;

function soffitOf(
  m: Model,
  input: SoffitInput | undefined,
  old: Soffit | null,
  gable: boolean,
): Soffit | null {
  if (input === undefined) return old;
  if (input === null) return null;
  const wood = Object.values(m.materials).find((x) => x.name === 'Dřevo')?.id ?? '';
  const s: Soffit = {
    materialId: input.materialId ?? old?.materialId ?? wood,
    thickness: input.thickness ?? old?.thickness ?? 20,
    placement: gable ? 'parallel' : (input.placement ?? old?.placement ?? 'parallel'),
  };
  if (!m.materials[s.materialId]) fail('invalid', 'Materiál podbití neexistuje');
  if (!(s.thickness > 0)) fail('invalid', 'Tloušťka podbití musí být kladná');
  return s;
}

export const roofTypeSetOverhang = defineCommand<{
  typeId: Id;
  offset?: number;
  eave?: SoffitInput;
  gable?: SoffitInput;
}>({
  name: 'roofType.setOverhang',
  label: 'Přesah a podbití typu střechy',
  description:
    'Nastaví přesah typu střechy: offset = posun hranice přesahu od referenční čáry (vnější líc zdi) ven (+) ' +
    'nebo dovnitř (−) v mm; eave / gable = podbití okapu / štítu (materialId, thickness mm, placement ' +
    'parallel = rovnoběžně s krokvemi, horizontal = vodorovně, jen okap), null = bez podbití. Vrstvy, které ' +
    'v přesahu končí, nastaví roofType.setLayerOverhang. Výsledek ukáže dotaz roof.overhang.',
  group: GROUP,
  params: S.object(
    { typeId: S.id, offset: S.number('posun hranice přesahu (mm, + ven)'), eave: SOFFIT, gable: SOFFIT },
    ['typeId'],
  ),
  run(model, p) {
    const t = roofTypeOf(model, p.typeId);
    const old: RoofOverhang = t.overhang ?? { offset: 0, eave: null, gable: null };
    const overhang: RoofOverhang = {
      offset: p.offset ?? old.offset,
      eave: soffitOf(model, p.eave, old.eave, false),
      gable: soffitOf(model, p.gable, old.gable, true),
    };
    return { model: { ...model, roofTypes: { ...model.roofTypes, [t.id]: { ...t, overhang } } } };
  },
});

export const roofTypeSetLayerOverhang = defineCommand<{
  typeId: Id;
  layerIndex: number;
  overhang: LayerOverhang | 'auto';
}>({
  name: 'roofType.setLayerOverhang',
  label: 'Vrstva v přesahu',
  description:
    'U vrstvy skladby typu střechy (index odspodu) nastaví, zda v přesahu za lícem zdi pokračuje (continue) ' +
    'nebo končí u stěny (stop); auto = podle polohy (nad nosnou vrstvou pokračuje, nosná a pod ní končí). ' +
    'Skladba je sdílená – platí pro všechny typy se stejnou skladbou.',
  group: GROUP,
  params: S.object(
    {
      typeId: S.id,
      layerIndex: { type: 'integer', minimum: 0 },
      overhang: S.enumOf([...LAYER_OVERHANGS, 'auto'], 'continue / stop / auto'),
    },
    ['typeId', 'layerIndex', 'overhang'],
  ),
  run(model, p) {
    const t = roofTypeOf(model, p.typeId);
    const c = model.compositions[t.compositionId] ?? fail('not-found', 'Skladba typu neexistuje');
    if (!c.layers[p.layerIndex]) fail('invalid', `Vrstva ${p.layerIndex} neexistuje`);
    const layers = c.layers.map((l, i) => {
      if (i !== p.layerIndex) return l;
      const { overhang: _o, ...rest } = l;
      return p.overhang === 'auto' ? rest : { ...rest, overhang: p.overhang };
    });
    return { model: putCompositionLayers(model, c, layers) };
  },
});
