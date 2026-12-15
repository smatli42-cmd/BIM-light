// Úpravy kresleného profilu (editor profilu, atyp A3a, navrh-atyp-nabytek-2 3.2): přidat uzavřený tvar (obrys
// nebo otvor), odebrat kruh, posunout vrchol, řídicí kóty (přidat, smazat, nové číslo protáhne tvar) a celková
// šířka / výška. Jeden nakreslený tvar, tah bodu nebo nové číslo kóty = jeden krok Zpět.
import { withContourVertex } from '../../profile/contour.ts';
import {
  applyProfileDim,
  applyProfileSize,
  profileDimValue,
  remapProfileDims,
  validProfileDims,
} from '../../profile/dims.ts';
import { addContourRing, removeContourRing } from '../../profile/rings.ts';
import type { Contour, ProfileDef, VertexRef } from '../../profile/types.ts';
import type { Model } from '../../model/types.ts';
import { S } from '../schema.ts';
import { defineCommand, fail } from '../types.ts';
import { drawnOf, GROUP, okContour, profileOf, putProfile, RING, ringIn, VERTEX } from './shared.ts';

type RefMap = (r: VertexRef) => VertexRef | null;

/** Profil s novým obrysem; `map` přečísluje odkazy kót (kruh pryč = kóta odpadne), kóty bez bodů odpadnou. */
function withContour(m: Model, p: ProfileDef, contour: Contour, map: RefMap = (r) => r): Model {
  const dims = validProfileDims(contour, remapProfileDims(p.dims ?? [], map));
  const { dims: _d, ...rest } = p;
  return putProfile(m, { ...rest, shape: { kind: 'drawn', contour }, ...(dims.length && { dims }) });
}

export const profileAddRing = defineCommand<{
  profileId: string;
  ring: { points: { x: number; y: number }[]; bulges?: number[] };
}>({
  name: 'profile.addRing',
  label: 'Přidat tvar profilu',
  description:
    'Přidá uzavřený tvar do kresleného profilu: první je obrys, tvar uvnitř obrysu je otvor, tvar kolem celého ' +
    'obrysu ho nahradí (otvory zůstanou). Tvar, který obrys protíná, se odmítne (drážky kresli v obrysu).',
  group: GROUP,
  params: S.object({ profileId: S.id, ring: RING }, ['profileId', 'ring']),
  run(model, p) {
    const prof = profileOf(model, p.profileId);
    const old = drawnOf(prof).contour;
    const c = okContour(addContourRing(old, ringIn(p.ring)));
    // Nahrazený vnější obrys: kóty k jeho vrcholům odpadnou (otvory zůstanou s kótami).
    const map: RefMap = (r) => (r.ring === 0 && c.points !== old.points ? null : r);
    return { model: withContour(model, prof, c, map) };
  },
});

export const profileRemoveRing = defineCommand<{ profileId: string; ring: number }>({
  name: 'profile.removeRing',
  label: 'Smazat tvar profilu',
  description: 'Odebere z kresleného profilu kruh ring (0 = obrys – profil zůstane prázdný, 1… = otvor).',
  group: GROUP,
  params: S.object({ profileId: S.id, ring: { type: 'integer', minimum: 0 } }, ['profileId', 'ring']),
  run(model, p) {
    const prof = profileOf(model, p.profileId);
    const map: RefMap = (r) =>
      p.ring === 0 || r.ring === p.ring ? null : r.ring > p.ring ? { ...r, ring: r.ring - 1 } : r;
    return { model: withContour(model, prof, removeContourRing(drawnOf(prof).contour, p.ring), map) };
  },
});

export const profileSetVertex = defineCommand<{
  profileId: string;
  ring: number;
  index: number;
  point: { x: number; y: number };
}>({
  name: 'profile.setVertex',
  label: 'Posunout bod profilu',
  description: 'Posune vrchol index kruhu ring kresleného profilu na bod point (mm průřezu).',
  group: GROUP,
  params: S.object(
    {
      profileId: S.id,
      ring: { type: 'integer', minimum: 0 },
      index: { type: 'integer', minimum: 0 },
      point: S.point,
    },
    ['profileId', 'ring', 'index', 'point'],
  ),
  run(model, p) {
    const prof = profileOf(model, p.profileId);
    const c = drawnOf(prof).contour;
    const ring = p.ring === 0 ? c : c.holes?.[p.ring - 1];
    if (!ring?.points[p.index]) fail('not-found', `Bod ${p.index} kruhu ${p.ring} v profilu není`);
    return { model: withContour(model, prof, withContourVertex(c, p.ring, p.index, p.point)) };
  },
});

export const profileAddDim = defineCommand<{
  profileId: string;
  a: VertexRef;
  b: VertexRef;
  dir: 'x' | 'y';
  offset?: number;
}>({
  name: 'profile.addDim',
  label: 'Kóta profilu',
  description:
    'Řídicí kóta kresleného profilu mezi vrcholy a a b ve směru dir (x vodorovně, y svisle), offset = odsazení ' +
    'kótovací čáry (mm). Nové číslo (profile.setDimValue) posune stranu b. Vrátí id kóty.',
  group: GROUP,
  params: S.object(
    {
      profileId: S.id,
      a: VERTEX,
      b: VERTEX,
      dir: S.enumOf(['x', 'y'], 'směr kóty'),
      offset: { type: 'number' },
    },
    ['profileId', 'a', 'b', 'dir'],
  ),
  run(model, p) {
    const prof = profileOf(model, p.profileId);
    const c = drawnOf(prof).contour;
    const v = profileDimValue(c, p);
    if (v === null) fail('not-found', 'Konec kóty v profilu není');
    if (v < 0.01) fail('invalid', 'Body kóty mají ve směru kóty nulovou vzdálenost');
    const dims = prof.dims ?? [];
    const id = `k${Math.max(0, ...dims.map((d) => Number(d.id.slice(1)) || 0)) + 1}`;
    const dim = { id, a: p.a, b: p.b, dir: p.dir, offset: p.offset ?? 10 };
    return { model: putProfile(model, { ...prof, dims: [...dims, dim] }), created: [id] };
  },
});

export const profileDeleteDim = defineCommand<{ profileId: string; dimId: string }>({
  name: 'profile.deleteDim',
  label: 'Smazat kótu profilu',
  description: 'Smaže řídicí kótu dimId kresleného profilu (tvar se nemění).',
  group: GROUP,
  params: S.object({ profileId: S.id, dimId: { type: 'string' } }, ['profileId', 'dimId']),
  run(model, p) {
    const prof = profileOf(model, p.profileId);
    const dims = (prof.dims ?? []).filter((d) => d.id !== p.dimId);
    if (dims.length === (prof.dims ?? []).length) fail('not-found', `Kóta ${p.dimId} v profilu není`);
    const { dims: _d, ...rest } = prof;
    return { model: putProfile(model, { ...rest, ...(dims.length && { dims }) }) };
  },
});

export const profileSetDimValue = defineCommand<{ profileId: string; dimId: string; value: number }>({
  name: 'profile.setDimValue',
  label: 'Rozměr profilu',
  description:
    'Nové číslo řídicí kóty kresleného profilu: dimId = id kóty (profile.get › dims), nebo width / height = ' +
    'celková šířka / výška. Tvar se protáhne: polovina tvaru za středem kóty (strana b) se posune, drážka u hrany ' +
    'jde s ní (Revit / Archicad Stretch). Převrácení tvaru = chyba.',
  group: GROUP,
  params: S.object(
    { profileId: S.id, dimId: { type: 'string' }, value: S.number('nová hodnota (mm)', { minimum: 0.1 }) },
    ['profileId', 'dimId', 'value'],
  ),
  examples: [{ profileId: '<id profilu>', dimId: 'width', value: 60 }],
  run(model, p) {
    const prof = profileOf(model, p.profileId);
    const c = drawnOf(prof).contour;
    if (p.dimId === 'width' || p.dimId === 'height')
      return {
        model: withContour(
          model,
          prof,
          okContour(applyProfileSize(c, p.dimId === 'width' ? 'x' : 'y', p.value)),
        ),
      };
    const d = prof.dims?.find((x) => x.id === p.dimId) ?? fail('not-found', `Kóta ${p.dimId} v profilu není`);
    return { model: withContour(model, prof, okContour(applyProfileDim(c, d, p.value))) };
  },
});

export const PROFILE_EDIT_COMMANDS = [
  profileAddRing,
  profileRemoveRing,
  profileSetVertex,
  profileAddDim,
  profileDeleteDim,
  profileSetDimValue,
] as const;
