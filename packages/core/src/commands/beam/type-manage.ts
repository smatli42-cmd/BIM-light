// Příkazy: kopie, smazání s náhradou a vyčištění typů trámů (docs/maketa-editor-typu-ostatni.md, část 1 – stejně jako
// u stěn, desek a střech; Archicad Delete and Replace, Revit Purge Unused).
import { beamTypeHolders, isBeamTypeHeld, replaceBeamType, retyped } from '../../beam/type-holders.ts';
import type { BeamType } from '../../beam/types.ts';
import type { Id } from '../../ids/index.ts';
import { omitIds, putElements } from '../../model/update.ts';
import { S } from '../schema.ts';
import { keptTypes } from '../type-library/kept.ts';
import { defineCommand, fail } from '../types.ts';
import { beamOf, beamTypeOf } from './shared.ts';
import { nextBeamMark, putBeamType } from './types.ts';

export const beamTypeDuplicate = defineCommand<{ typeId: Id; name?: string; mark?: string; beamIds?: Id[] }>({
  name: 'beamType.duplicate',
  label: 'Duplikovat typ trámu',
  description:
    'Zkopíruje typ trámu (nový název a další volná značka, nebo zadaná mark); vrací id kopie. beamIds = trámy ' +
    'tohoto typu, které rovnou přejdou na kopii („upravit jen kopii“); trám z krovu se tím zamkne.',
  group: 'Krov',
  params: S.object(
    {
      typeId: S.id,
      name: { type: 'string', description: 'název kopie' },
      mark: { type: 'string', description: 'značka kopie' },
      beamIds: { type: 'array', items: S.id, description: 'trámy typu, které přejdou na kopii' },
    },
    ['typeId'],
  ),
  run(model, p, ctx) {
    const t = beamTypeOf(model, p.typeId);
    const { source: _s, ...rest } = t;
    const copy: BeamType = {
      ...rest,
      id: ctx.newId(),
      name: p.name ?? `${t.name} (kopie)`,
      mark: p.mark ?? nextBeamMark(model),
    };
    const beams = (p.beamIds ?? []).map((id) => beamOf(model, id));
    if (beams.some((b) => b.typeId !== t.id)) fail('invalid-params', `Některý trám není typu „${t.name}“`);
    const m = putBeamType(model, copy);
    return {
      model: beams.length
        ? putElements(
            m,
            beams.map((b) => retyped(b, copy.id)),
          )
        : m,
      created: [copy.id],
    };
  },
});

export const beamTypeDelete = defineCommand<{ typeId: Id; replacementId?: Id }>({
  name: 'beamType.delete',
  label: 'Smazat typ trámu',
  description:
    'Smaže typ trámu. Používají-li ho trámy, sloupky schodiště nebo nastavení krovu, je nutná náhrada ' +
    'replacementId: všichni dostanou náhradní typ. Bez náhrady se smazání odmítne.',
  group: 'Krov',
  params: S.object({ typeId: S.id, replacementId: S.id }, ['typeId']),
  run(model, p) {
    const t = beamTypeOf(model, p.typeId);
    const h = beamTypeHolders(model, t.id);
    if (!p.replacementId && isBeamTypeHeld(model, t.id))
      fail(
        'invalid',
        `Typ „${t.name}“ používá ${h.beams.length + h.stairPosts} trámů nebo sloupků schodiště a ` +
          `${h.frames.length} krovů; zvol náhradu`,
      );
    if (p.replacementId === t.id) fail('invalid', 'Náhrada musí být jiný typ');
    const m = p.replacementId ? replaceBeamType(model, t.id, beamTypeOf(model, p.replacementId).id) : model;
    return { model: { ...m, beamTypes: omitIds(m.beamTypes, [t.id]) } };
  },
});

export const beamTypePurgeUnused = defineCommand<Record<string, never>>({
  name: 'beamType.purgeUnused',
  label: 'Vyčistit nepoužité typy trámů',
  description:
    'Smaže typy trámů, které nepoužívá žádný trám, sloupek schodiště ani nastavení krovu (jako Purge v Revitu). ' +
    'Jeden typ v projektu vždy zůstane.',
  group: 'Krov',
  params: S.object({}, []),
  run: (m) => ({ model: { ...m, beamTypes: keptTypes(m.beamTypes, (id) => isBeamTypeHeld(m, id)) } }),
});
