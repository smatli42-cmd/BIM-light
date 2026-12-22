// Příkazy: typy trámů (S4a, editor typů → záložka Trámy). Typ = průřez + materiál a výchozí hodnoty nově kreslených
// trámů (zakončení, prvek krovu). Změna průřezu a materiálu se projeví u všech trámů typu, výchozí hodnoty ne.
import { BEAM_TYPE_LIBRARY, TIMBER_C24 } from '../../beam/library.ts';
import { STEEL_S235, STEEL_TYPE_LIBRARY } from '../../beam/library-steel.ts';
import { RECT_PROFILE, type BeamProfile } from '../../beam/profile.ts';
import { withHatchesFor } from '../../hatch/project.ts';
import type { BeamIfcClass, BeamRole, BeamType, BeamTypeCut } from '../../beam/types.ts';
import { nextTypeMark } from '../../model/next-mark.ts';
import type { Model } from '../../model/types.ts';
import { uniqueName } from '../../model/unique-name.ts';
import { S } from '../schema.ts';
import { defineCommand, fail } from '../types.ts';
import { beamTypeOf, checkSection } from './shared.ts';
import { checkProfile } from './profile.ts';
import { defaultsPatch, TYPE_FIELDS } from './type-fields.ts';

export const putBeamType = (m: Model, t: BeamType): Model => ({
  ...m,
  beamTypes: { ...m.beamTypes, [t.id]: t },
});

function checkMaterial(m: Model, id: string): string {
  return m.materials[id] ? id : fail('not-found', `Materiál ${id} neexistuje`);
}

/** Další volná značka T1, T2… (ocelové profily ze vzoru O1, O2…). */
export const nextBeamMark = (m: Model, base = 'T1'): string =>
  nextTypeMark(
    Object.values(m.beamTypes).map((t) => t.mark),
    base,
  );

/** Hodnoty typu, které jde zadat při vzniku i změnit; null u výchozích hodnot = zrušit. */
export interface BeamTypeFields {
  name?: string;
  mark?: string;
  width?: number;
  height?: number;
  materialId?: string;
  profile?: BeamProfile;
  description?: string;
  ifcClass?: BeamIfcClass | null;
  startCut?: BeamTypeCut | null;
  endCut?: BeamTypeCut | null;
  role?: BeamRole | null;
}

const TEMPLATES = [...BEAM_TYPE_LIBRARY, ...STEEL_TYPE_LIBRARY];
const templateKey = (t: BeamType) => t.source?.itemId ?? t.id;

/** Vzor z knihovny; jeho materiál se doplní, když v projektu není. */
function fromTemplate(m: Model, key: string): { model: Model; base: BeamType } {
  const item = TEMPLATES.find((t) => templateKey(t) === key) ?? fail('not-found', `Vzor ${key} neexistuje`);
  if (m.materials[item.materialId]) return { model: m, base: item };
  const lib = [TIMBER_C24, STEEL_S235].find((x) => x.id === item.materialId) ?? TIMBER_C24;
  const materials = { ...m.materials, [lib.id]: lib };
  return { model: { ...m, materials, display: withHatchesFor(m.display, [lib]) }, base: item };
}

export const beamTypeCreate = defineCommand<BeamTypeFields & { template?: string }>({
  name: 'beamType.create',
  label: 'Nový typ trámu',
  description:
    'Vytvoří typ trámu: průřez width × height (mm), materiál (bez něj dřevo C24 z knihovny, jinak první ' +
    'dřevo projektu), název (výchozí „š/v“ + materiál) a značka (výchozí další volná T1, T2…). profile = tvar ' +
    'průřezu: rect (plný obdélník, výchozí), rhs + t (jekl), ipe + tw, tf (I profil), u + tw, tf, l + t (úhelník). ' +
    'template = klíč knihovny (80x160, ipe-200…): průřez, tvar i materiál ze vzoru, zadaná pole ho přepíšou. ' +
    'startCut, endCut, role = výchozí zakončení a prvek krovu nově kreslených trámů.',
  group: 'Krov',
  params: S.object({ template: S.enumOf(TEMPLATES.map(templateKey), 'vzor z knihovny'), ...TYPE_FIELDS }, []),
  run(start, p, ctx) {
    const lib = p.template ? fromTemplate(start, p.template) : null;
    const model = lib?.model ?? start;
    const wood =
      model.materials['mat-timber-c24']?.id ??
      Object.values(model.materials).find((x) => x.category === 'Dřevo')?.id;
    const materialId = checkMaterial(
      model,
      p.materialId ?? lib?.base.materialId ?? wood ?? fail('invalid', 'Zadej materiál'),
    );
    const size = (v: number | undefined, what: string) =>
      checkSection(v ?? fail('invalid-params', 'Zadej šířku a výšku průřezu, nebo vzor template'), what);
    const width = size(p.width ?? lib?.base.width, 'Šířka');
    const height = size(p.height ?? lib?.base.height, 'Výška');
    const names = Object.values(model.beamTypes).map((t) => t.name);
    const t: BeamType = {
      id: ctx.newId(),
      name: p.name?.trim() || (lib ? uniqueName(names, lib.base.name) : `${width}/${height}`),
      mark: p.mark?.trim() || nextBeamMark(model, lib?.base.mark),
      width,
      height,
      profile: checkProfile(p.profile ?? lib?.base.profile ?? RECT_PROFILE, width, height),
      materialId,
      ...(lib?.base.source && { source: lib.base.source }),
    };
    return { model: putBeamType(model, defaultsPatch(t, p)), created: [t.id] };
  },
});

export const beamTypeUpdate = defineCommand<BeamTypeFields & { typeId: string }>({
  name: 'beamType.update',
  label: 'Upravit typ trámu',
  description:
    'Změní typ trámu: název, značku, šířku a výšku průřezu v mm, tvar profile a materiál (projeví se u všech ' +
    'trámů typu), popis do výpisu description a třídu ifcClass. Výchozí zakončení startCut / endCut a výchozí ' +
    'prvek krovu role platí jen pro nově kreslené trámy, nakreslené se nezmění; null = zrušit.',
  group: 'Krov',
  params: S.object({ typeId: S.id, ...TYPE_FIELDS }, ['typeId']),
  run(model, p) {
    const t = beamTypeOf(model, p.typeId);
    const next: BeamType = {
      ...t,
      ...(p.name !== undefined && { name: p.name.trim() || t.name }),
      ...(p.mark !== undefined && { mark: p.mark.trim() }),
      ...(p.width !== undefined && { width: checkSection(p.width, 'Šířka') }),
      ...(p.height !== undefined && { height: checkSection(p.height, 'Výška') }),
      ...(p.materialId !== undefined && { materialId: checkMaterial(model, p.materialId) }),
    };
    const profile = checkProfile(p.profile ?? next.profile, next.width, next.height);
    return { model: putBeamType(model, defaultsPatch({ ...next, profile }, p)) };
  },
});
