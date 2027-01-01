// Příkazy přesahu střechy jen z části skladby (pokyn uživatele 2026-12-01, návrh P1 + P2): u vrstvy skladby
// „V přesahu“ pokračuje / končí u stěny (bez hodnoty podle polohy vůči krokvím), u typu střechy odsazení
// hranice přesahu a podbití okapu a štítu. Geometrie se počítá z modelu (roof-overhang/).
import type { Id } from '../../ids/index.ts';
import type { Model } from '../../model/types.ts';
import { allRoofs } from '../../roof/queries.ts';
import { hollowTooLow, minHollowHeight } from '../../roof-overhang/hollow.ts';
import {
  DEFAULT_HOLLOW_HEIGHT,
  SOFFIT_PLACEMENTS,
  type RoofOverhang,
  type Soffit,
} from '../../roof/types.ts';
import { LAYER_OVERHANGS, type LayerOverhang } from '../../wall-type/types.ts';
import { putCompositionLayers } from '../composition/type-layers.ts';
import { S, type JsonSchema } from '../schema.ts';
import { defineCommand, fail } from '../types.ts';
import { roofTypeOf, woodId } from './shared.ts';

const GROUP = 'Typ střechy';

const SOFFIT: JsonSchema = {
  oneOf: [
    S.object(
      {
        materialId: S.id,
        thickness: S.number('tloušťka podbití (mm)'),
        placement: S.enumOf(
          SOFFIT_PLACEMENTS,
          'parallel = rovnoběžně s krokvemi, horizontal = vodorovně, hollow = dutý bedněný okap (jen okap)',
        ),
        height: S.number('hollow: výška čela (mm), spodek podhledu se dopočítá', { minimum: 1 }),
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
  const placement = gable ? 'parallel' : (input.placement ?? old?.placement ?? 'parallel');
  const s: Soffit = {
    materialId: input.materialId ?? old?.materialId ?? woodId(m) ?? '',
    thickness: input.thickness ?? old?.thickness ?? 20,
    placement,
    ...(placement === 'hollow' && { height: input.height ?? old?.height ?? DEFAULT_HOLLOW_HEIGHT }),
  };
  if (!m.materials[s.materialId]) fail('invalid', 'Materiál podbití neexistuje');
  if (!(s.thickness > 0)) fail('invalid', 'Tloušťka podbití musí být kladná');
  return s;
}

/** Čelo dutého okapu, které by bylo nižší než skladba nad zdí, příkaz odmítne s nejmenší výškou. */
function checkHollow(m: Model, typeId: Id, e: Soffit | null) {
  if (e?.placement !== 'hollow') return;
  const roofs = allRoofs(m).filter((r) => r.typeId === typeId && !r.hollowEave);
  const min = Math.max(0, ...roofs.map((r) => minHollowHeight(m, r, e.thickness)));
  if ((e.height ?? 0) < min) fail('invalid', hollowTooLow(min));
}

export const roofTypeSetOverhang = defineCommand<{
  typeId: Id;
  offset?: number;
  rafterWidth?: number;
  eave?: SoffitInput;
  gable?: SoffitInput;
}>({
  name: 'roofType.setOverhang',
  label: 'Přesah a podbití typu střechy',
  description:
    'Nastaví přesah typu střechy: offset = posun hranice přesahu od referenční čáry (vnější líc zdi) ven (+) ' +
    'nebo dovnitř (−) v mm; rafterWidth = šířka krajní krokve v přesahu štítu (mm, výchozí 80; krov ' +
    'střechy má přednost); eave / gable = podbití okapu / štítu (materialId, thickness mm, placement ' +
    'parallel = rovnoběžně s krokvemi, horizontal = vodorovně, hollow = dutý bedněný okap s výškou čela height; ' +
    'poslední dvě jen okap), null = bez podbití. Vrstvy, které ' +
    'v přesahu končí, nastaví roofType.setLayerOverhang. Výsledek ukáže dotaz roof.overhang.',
  group: GROUP,
  params: S.object(
    {
      typeId: S.id,
      offset: S.number('posun hranice přesahu (mm, + ven)'),
      rafterWidth: S.number('šířka krajní krokve v přesahu štítu (mm)', { minimum: 1 }),
      eave: SOFFIT,
      gable: SOFFIT,
    },
    ['typeId'],
  ),
  run(model, p) {
    const t = roofTypeOf(model, p.typeId);
    const old: RoofOverhang = t.overhang ?? { offset: 0, eave: null, gable: null };
    const width = p.rafterWidth ?? old.rafterWidth;
    if (width !== undefined && !(width > 0)) fail('invalid', 'Šířka krajní krokve musí být kladná');
    const overhang: RoofOverhang = {
      offset: p.offset ?? old.offset,
      ...(width !== undefined && { rafterWidth: width }),
      eave: soffitOf(model, p.eave, old.eave, false),
      gable: soffitOf(model, p.gable, old.gable, true),
    };
    const next = { ...model, roofTypes: { ...model.roofTypes, [t.id]: { ...t, overhang } } };
    // Jen když se okap zadává: nejmenší výšku mohl zvýšit sklon nebo skladba a čelo se pak zvedne samo.
    if (p.eave) checkHollow(next, t.id, overhang.eave);
    return { model: next };
  },
});

export const roofTypeSetLayerOverhang = defineCommand<{
  typeId: Id;
  layerIndex: number;
  overhang: LayerOverhang | 'auto';
  materialId?: Id | null;
}>({
  name: 'roofType.setLayerOverhang',
  label: 'Vrstva v přesahu',
  description:
    'U vrstvy skladby typu střechy (index odspodu) nastaví, zda v přesahu za lícem zdi pokračuje (continue), ' +
    'pokračuje jen krokvemi (rafters – okap pás dřeva, štít krajní krokev, izolace končí) nebo končí u stěny ' +
    '(stop); auto = podle polohy (nad nosnou vrstvou pokračuje, nosná jen krokve, pod ní končí). materialId = ' +
    'materiál krokví v přesahu (null = Dřevo). Skladba je sdílená – platí pro všechny typy se stejnou skladbou.',
  group: GROUP,
  params: S.object(
    {
      typeId: S.id,
      layerIndex: { type: 'integer', minimum: 0 },
      overhang: S.enumOf([...LAYER_OVERHANGS, 'auto'], 'continue / rafters / stop / auto'),
      materialId: { oneOf: [S.id, { type: 'null' }], description: 'materiál krokví v přesahu; null = Dřevo' },
    },
    ['typeId', 'layerIndex', 'overhang'],
  ),
  run(model, p) {
    const t = roofTypeOf(model, p.typeId);
    const c = model.compositions[t.compositionId] ?? fail('not-found', 'Skladba typu neexistuje');
    if (!c.layers[p.layerIndex]) fail('invalid', `Vrstva ${p.layerIndex} neexistuje`);
    if (p.materialId && !model.materials[p.materialId]) fail('invalid', 'Materiál krokví neexistuje');
    const layers = c.layers.map((l, i) => {
      if (i !== p.layerIndex) return l;
      const { overhang: _o, overhangMaterialId: old, ...rest } = l;
      const mat = p.materialId === undefined ? old : (p.materialId ?? undefined);
      return {
        ...rest,
        ...(p.overhang !== 'auto' && { overhang: p.overhang }),
        ...(mat && { overhangMaterialId: mat }),
      };
    });
    return { model: putCompositionLayers(model, c, layers) };
  },
});
