// Příkazy generátoru krovu (S4b): změna nastavení, smazání krovu a „Vrátit generátoru“ (základ 16 –
// zamčený ručně upravený trám se odemkne a generátor ho přepočítá).
import type { Beam } from '../../beam/types.ts';
import type { Id } from '../../ids/index.ts';
import type { Model } from '../../model/types.ts';
import { putElements, omitIds } from '../../model/update.ts';
import { deleteElements } from '../../rules/delete.ts';
import { frameBeams, frameOfRoof, generateFrame } from '../../roof-frame/generate.ts';
import { FRAME_SETTINGS_SCHEMA } from '../../roof-frame/params.ts';
import type { RoofFrame } from '../../roof-frame/types.ts';
import { BEAM_IDS, beamOf } from '../beam/shared.ts';
import { S } from '../schema.ts';
import { defineCommand, fail } from '../types.ts';
import { mergeSettings, type FrameSettingsParams } from './create.ts';

const frameOf = (m: Model, roofId: Id): RoofFrame =>
  frameOfRoof(m, roofId) ?? fail('not-found', `Střecha ${roofId} nemá krov (roofFrame.create)`);

const unlock = (b: Beam): Beam => (b.generator ? { ...b, generator: { ...b.generator, locked: false } } : b);

export const roofFrameUpdate = defineCommand<{ roofId: string; restoreAll?: boolean } & FrameSettingsParams>({
  name: 'roofFrame.update',
  label: 'Nastavení krovu',
  description:
    'Změní nastavení generátoru krovu střechy roofId (stejná pole jako roofFrame.create) a trámy přepočítá. ' +
    'restoreAll = vrátit generátoru všechny ručně upravené (zamčené) i smazané trámy.',
  group: 'Krov',
  params: S.object(
    {
      roofId: S.id,
      restoreAll: { type: 'boolean', description: 'odemknout a obnovit všechny trámy generátoru' },
      ...FRAME_SETTINGS_SCHEMA,
    },
    ['roofId'],
  ),
  run(model, p, ctx) {
    const f = frameOf(model, p.roofId);
    const { roofId: _r, restoreAll, ...rest } = p;
    const frame: RoofFrame = {
      ...f,
      settings: mergeSettings(model, f.settings, rest),
      removed: restoreAll ? [] : f.removed,
    };
    const base = restoreAll ? putElements(model, frameBeams(model, f.id).map(unlock)) : model;
    const m = { ...base, roofFrames: { ...base.roofFrames, [f.id]: frame } };
    return { model: generateFrame(m, frame, ctx.newId) };
  },
});

export const roofFrameDelete = defineCommand<{ roofIds: string[]; keepLocked?: boolean }>({
  name: 'roofFrame.delete',
  label: 'Smazat krov',
  description:
    'Smaže generátor krovu na střechách roofIds i všechny jeho trámy. keepLocked = ručně upravené (zamčené) ' +
    'trámy ponechat jako ruční trámy bez generátoru.',
  group: 'Krov',
  params: S.object(
    {
      roofIds: { type: 'array', items: S.id, minItems: 1 },
      keepLocked: { type: 'boolean', description: 'zamčené trámy ponechat jako ruční' },
    },
    ['roofIds'],
  ),
  run(model, p) {
    let m = model;
    for (const roofId of p.roofIds) {
      const f = frameOf(m, roofId);
      const beams = frameBeams(m, f.id);
      const kept = p.keepLocked ? beams.filter((b) => b.generator?.locked) : [];
      const manual = kept.map((b): Beam => {
        const { generator: _g, ...rest } = b;
        return rest;
      });
      const gone = beams.filter((b) => !kept.includes(b)).map((b) => b.id);
      m = putElements(deleteElements(m, gone), manual);
      m = { ...m, roofFrames: omitIds(m.roofFrames, [f.id]) };
    }
    return { model: m };
  },
});

export const beamRestoreGenerator = defineCommand<{ beamIds: string[] }>({
  name: 'beam.restoreGenerator',
  label: 'Vrátit generátoru',
  description:
    'Odemkne ručně upravené trámy z generátoru krovu a generátor je přepočítá na původní tvar (základ 16). ' +
    'Trám bez generátoru je chyba.',
  group: 'Krov',
  params: S.object({ beamIds: BEAM_IDS }, ['beamIds']),
  run(model, p, ctx) {
    const beams = p.beamIds.map((id) => beamOf(model, id));
    const frameIds = new Set(
      beams.map((b) => b.generator?.generatorId ?? fail('invalid', `Trám ${b.id} nevytvořil generátor`)),
    );
    let m = putElements(model, beams.map(unlock));
    for (const id of frameIds) {
      const f = m.roofFrames[id];
      if (f) m = generateFrame(m, f, ctx.newId);
    }
    return { model: m };
  },
});
