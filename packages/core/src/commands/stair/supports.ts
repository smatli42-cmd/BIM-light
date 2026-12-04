// Příkazy sloupků pod podestou (S5a, katalog-schodiste 9b): přidání, změna (poloha – úchop v půdorysu, profil,
// spodek, patka) a smazání jednoho sloupku. Sloupek je díl schodiště (`stair.supports`), stejný výsledek dá
// i stair.update › supports (celý seznam). Bod bez zadání = vnější roh první podesty (stair/supports.ts).
import type { Vec2 } from '../../geometry/index.ts';
import type { Id } from '../../ids/index.ts';
import { stairGeometry } from '../../stair/geometry.ts';
import { defaultSupportPoint } from '../../stair/supports.ts';
import type { Stair, StairSupport } from '../../stair/types.ts';
import type { Model } from '../../model/types.ts';
import { S, type JsonSchema } from '../schema.ts';
import { defineCommand, fail } from '../types.ts';
import { checkStair, GROUP, stairOf } from './shared.ts';

interface SupportFields {
  point?: Vec2;
  beamTypeId?: Id | null;
  bottomOffset?: number;
  footing?: boolean;
}

const FIELDS: Record<string, JsonSchema> = {
  point: { ...S.point, description: 'poloha osy sloupku v půdorysu (mm)' },
  beamTypeId: {
    oneOf: [S.id, { type: 'null' }],
    description: 'profil z typů trámů (beamType.list, ocelové profily); null = jekl 100/100/5',
  },
  bottomOffset: S.number('spodek sloupku pod úrovní nástupu (mm; kladně = níž, např. k terénu)'),
  footing: {
    type: 'boolean',
    description: 'betonová patka 500 × 500 × 800 pod sloupkem (výchozí bez patky)',
  },
};

function write(model: Model, s: Stair, supports: StairSupport[]) {
  const next = checkStair(model, { ...s, supports });
  return { model: { ...model, stairs: { ...model.stairs, [s.id]: next } } };
}

function indexOf(s: Stair, index: number): number {
  if (!Number.isInteger(index) || index < 0 || index >= s.supports.length)
    fail('not-found', `Schodiště ${s.id} nemá sloupek ${index} (má ${s.supports.length})`);
  return index;
}

export const stairAddSupport = defineCommand<{ stairId: Id } & SupportFields>({
  name: 'stair.addSupport',
  label: 'Přidat sloupek pod podestu',
  description:
    'Přidá schodišti stairId sloupek (díl schodiště): point (chybí = vnější roh první podesty, osa 50 mm od hran), ' +
    'profil beamTypeId, spodek bottomOffset pod nástupem, footing = patka. Vršek sahá na spodní líc schodiště ' +
    'nad bodem (stair.list › supportParts).',
  group: GROUP,
  params: S.object({ stairId: S.id, ...FIELDS }, ['stairId']),
  run(model, p) {
    const s = stairOf(model, p.stairId);
    const g = stairGeometry(model, s);
    const point = p.point ?? (typeof g === 'string' ? null : defaultSupportPoint(g));
    if (!point) fail('invalid-params', 'Schodiště nemá podestu – zadej point');
    const add: StairSupport = {
      point: { x: point.x, y: point.y },
      beamTypeId: p.beamTypeId ?? null,
      bottomOffset: p.bottomOffset ?? 0,
      footing: p.footing ?? false,
    };
    return write(model, s, [...s.supports, add]);
  },
});

export const stairUpdateSupport = defineCommand<{ stairId: Id; index: number } & SupportFields>({
  name: 'stair.updateSupport',
  label: 'Upravit sloupek schodiště',
  description:
    'Změní sloupek index (od 0) schodiště stairId: posun point (úchop v půdorysu), profil beamTypeId, ' +
    'spodek bottomOffset, patka footing.',
  group: GROUP,
  params: S.object({ stairId: S.id, index: S.number('pořadí sloupku od 0', { minimum: 0 }), ...FIELDS }, [
    'stairId',
    'index',
  ]),
  run(model, p) {
    const s = stairOf(model, p.stairId);
    const i = indexOf(s, p.index);
    const supports = s.supports.map((x, j) =>
      j !== i
        ? x
        : {
            point: p.point ? { x: p.point.x, y: p.point.y } : x.point,
            beamTypeId: p.beamTypeId === undefined ? x.beamTypeId : p.beamTypeId,
            bottomOffset: p.bottomOffset ?? x.bottomOffset,
            footing: p.footing ?? x.footing,
          },
    );
    return write(model, s, supports);
  },
});

export const stairDeleteSupport = defineCommand<{ stairId: Id; index: number }>({
  name: 'stair.deleteSupport',
  label: 'Smazat sloupek schodiště',
  description: 'Smaže sloupek index (od 0) schodiště stairId i s jeho patkou.',
  group: GROUP,
  params: S.object({ stairId: S.id, index: S.number('pořadí sloupku od 0', { minimum: 0 }) }, [
    'stairId',
    'index',
  ]),
  run(model, p) {
    const s = stairOf(model, p.stairId);
    const i = indexOf(s, p.index);
    return write(
      model,
      s,
      s.supports.filter((_, j) => j !== i),
    );
  },
});

export const STAIR_SUPPORT_COMMANDS = [stairAddSupport, stairUpdateSupport, stairDeleteSupport] as const;
