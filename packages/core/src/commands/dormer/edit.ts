// Příkazy vikýře: změna nastavení a polohy (info box, úchyty v půdorysu), smazání, odpojení od generátoru
// (Revit: díly jako samostatné prvky; „nepravidelný stávající vikýř lze odpojit a upravit ručně“) a vrácení
// ručně upravených dílů generátoru (základ 16).
import type { Id } from '../../ids/index.ts';
import type { Model } from '../../model/types.ts';
import { omitIds, putElements, putOpenings, putSlabOpenings } from '../../model/update.ts';
import { dormerGaps } from '../../dormer/knee-gap.ts';
import { dropDormer } from '../../dormer/follow.ts';
import { dormerEaveInfo, dormerEaveProblem } from '../../dormer/eave.ts';
import { dormerElements, dormerHoles, generateDormer } from '../../dormer/generate.ts';
import {
  dormerCeiling,
  flatCeilingProblem,
  flatCeilingWarning,
  followDormerCeilings,
} from '../../dormer/ceiling-part.ts';
import { dormerGeometry } from '../../dormer/geometry.ts';
import { sideOverhangNotes } from '../../dormer/side-room.ts';
import { DORMER_SETTINGS_SCHEMA } from '../../dormer/params.ts';
import type { Dormer, DormerSettings } from '../../dormer/types.ts';
import { STATUSES, type Status } from '../../model/types.ts';
import { roofOf } from '../roof/shared.ts';
import { S } from '../schema.ts';
import { defineCommand, fail } from '../types.ts';
import { checkSettings, DORMER_IDS, dormerOfId } from './shared.ts';

type UpdateParams = {
  dormerId: Id;
  edge?: number;
  along?: number;
  status?: Status;
} & Partial<DormerSettings>;

const lockAll = (m: Model, d: Dormer, locked: boolean): Model => {
  const set = <T extends { generator?: { generatorId: Id; locked: boolean; key?: string } }>(p: T): T =>
    p.generator ? { ...p, generator: { ...p.generator, locked } } : p;
  const parts = putSlabOpenings(
    putElements(m, dormerElements(m, d.id).map(set)),
    dormerHoles(m, d.id).map(set),
  );
  const own = dormerCeiling(m, d.id);
  const all = own ? { ...parts, ceilings: { ...parts.ceilings, [own.id]: set(own) } } : parts;
  return putOpenings(all, dormerGaps(m, d.id).map(set));
};

export const dormerUpdate = defineCommand<UpdateParams>({
  name: 'dormer.update',
  label: 'Upravit vikýř',
  description:
    'Změní vikýř dormerId: šířku, výšku čela, odstup od okapu, sklon a přesahy střechy vikýře, okap (eave), rovný ' +
    'podhled (flatCeiling, clearHeight), typy stěn a střechy, polohu podél okapu (along, mm od začátku hrany) i stav; díly se přepočítají najednou, okna ' +
    'v čele zůstanou uprostřed. Zamčené (ručně upravené) díly se nemění.',
  group: 'Střecha',
  params: S.object(
    {
      dormerId: S.id,
      edge: { type: 'integer', minimum: 0, description: 'index okapové hrany hlavní střechy' },
      along: S.number('střed čela od začátku hrany (mm)'),
      status: S.enumOf(STATUSES, 'stav'),
      ...DORMER_SETTINGS_SCHEMA,
    },
    ['dormerId'],
  ),
  run(model, p, ctx) {
    const d = dormerOfId(model, p.dormerId);
    const { dormerId: _id, edge, along, status, ...rest } = p;
    // Čelo stojící před okapem jde na střechu nejblíž od okapu.
    const back = rest.front === 'roof' && rest.eaveDistance === undefined && d.settings.eaveDistance < 0;
    const settings = checkSettings(model, { ...d.settings, ...rest, ...(back && { eaveDistance: 0 }) });
    const next: Dormer = {
      ...d,
      settings,
      ...(edge !== undefined && { edge }),
      ...(along !== undefined && { along }),
      ...(status && { status }),
    };
    const roof = roofOf(model, d.roofId);
    const geo = dormerGeometry(model, roof, next);
    if (typeof geo === 'string') return fail('invalid', geo);
    // Jen když se okap zadává: nejmenší výšku mohla zvýšit hlavní střecha nebo typ a čelo se pak zvedne samo.
    const eave = [rest.eave, rest.eaveHeight, rest.eaveBoard].some((v) => v !== undefined);
    const low = eave ? dormerEaveProblem(model, roof, next, geo) : null;
    if (low) fail('invalid', low);
    const ceiling = rest.flatCeiling !== undefined || rest.clearHeight !== undefined;
    const high = ceiling ? flatCeilingProblem(model, next) : null;
    if (high) fail('invalid', high);
    // Vypnutý rovný podhled zmizí, i když byl ručně upravený.
    const own = rest.flatCeiling === false ? dormerCeiling(model, d.id) : undefined;
    const clean = own ? { ...model, ceilings: omitIds(model.ceilings, [own.id]) } : model;
    const built = generateDormer({ ...clean, dormers: { ...model.dormers, [d.id]: next } }, next, ctx.newId);
    const m = followDormerCeilings(model, built, ctx.newId);
    const warnings = [dormerEaveInfo(m, next)?.warning, flatCeilingWarning(m, next)].filter((w) => !!w);
    return { model: m, notes: [...sideOverhangNotes(model, roof, next, geo), ...(warnings as string[])] };
  },
});

export const dormerDelete = defineCommand<{ dormerIds: Id[]; keepLocked?: boolean }>({
  name: 'dormer.delete',
  label: 'Smazat vikýř',
  description:
    'Smaže vikýře i jejich díly (čelo, bočnice, střecha, otvor v hlavní střeše – střecha se zase uzavře). ' +
    'keepLocked = ručně upravené (zamčené) díly ponechat jako samostatné prvky.',
  group: 'Střecha',
  params: S.object(
    { dormerIds: DORMER_IDS, keepLocked: { type: 'boolean', description: 'zamčené díly ponechat' } },
    ['dormerIds'],
  ),
  run(model, p) {
    let m = model;
    for (const id of p.dormerIds) {
      const d = dormerOfId(m, id);
      m = dropDormer(p.keepLocked ? m : lockAll(m, d, false), d);
    }
    return { model: m };
  },
});

export const dormerDetach = defineCommand<{ dormerIds: Id[] }>({
  name: 'dormer.detach',
  label: 'Odpojit vikýř',
  description:
    'Odpojí vikýř od generátoru (nepravidelný stávající vikýř): díly zůstanou jako samostatné stěny, střecha ' +
    'a otvor, které jde upravit ručně; vikýř jako celek zanikne.',
  group: 'Střecha',
  params: S.object({ dormerIds: DORMER_IDS }, ['dormerIds']),
  run(model, p) {
    let m = model;
    for (const id of p.dormerIds) {
      const d = dormerOfId(m, id);
      m = dropDormer(lockAll(m, d, true), d);
    }
    return { model: m };
  },
});

export const dormerRestore = defineCommand<{ dormerId: Id }>({
  name: 'dormer.restore',
  label: 'Vrátit vikýř generátoru',
  description: 'Odemkne ručně upravené díly vikýře a obnoví smazané; díly se přepočítají z nastavení.',
  group: 'Střecha',
  params: S.object({ dormerId: S.id }, ['dormerId']),
  run(model, p, ctx) {
    const d = { ...dormerOfId(model, p.dormerId), removed: [] };
    const m = lockAll({ ...model, dormers: { ...model.dormers, [d.id]: d } }, d, false);
    // Vikýř, který se do roviny vejde jen s kratší ruční střechou: bez zámku by díly nikdo nepočítal.
    const geo = dormerGeometry(m, roofOf(m, d.roofId), d);
    if (typeof geo === 'string') return fail('invalid', `Vrátit generátoru nejde. ${geo}`);
    return { model: generateDormer(m, d, ctx.newId) };
  },
});
