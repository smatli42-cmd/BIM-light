// Příkazy: vršek stěny ke střeše a odpojení (střechy S3; Revit „Připojit vršek / Odpojit vršek“ ke
// střeše, Archicad „oříznout ke střeše“). Vazba je uložený vztah – tvar vršku (štít, nadezdívka) se vždy
// počítá ze spodního líce střechy, takže změna sklonu nebo posun střechy stěnu přepočítá.
import type { Id } from '../../ids/index.ts';
import { putElements } from '../../model/update.ts';
import { roofAboveWall, withoutRoof } from '../../wall-roof/attach.ts';
import { wallOf } from '../lookup.ts';
import { roofOf } from '../roof/shared.ts';
import { S } from '../schema.ts';
import { defineCommand, fail } from '../types.ts';
import { WALL_IDS } from './shared.ts';
import { wallAttachRoofBase } from './attach-base.ts';
import { wallSetPlateDetail } from './plate-detail.ts';
import { wallSetRingBeam } from './ring-beam.ts';

export const wallAttachRoof = defineCommand<{ wallIds: Id[]; roofId?: Id; offset?: number }>({
  name: 'wall.attachRoof',
  label: 'Vršek ke střeše',
  description:
    'Připojí vršek stěn ke spodnímu líci střechy (Revit Attach Top ke střeše): pod střechou vršek sleduje ' +
    'roviny střechy (štítová zeď dostane tvar štítu, nadezdívka sahá pod krokve) – stěna se protáhne nahoru ' +
    'i zkrátí; mimo půdorys střechy zůstane výška stěny. Změna sklonu, výšky nebo posun střechy stěnu ' +
    'přepočítá. Bez roofId se najde střecha nad stěnou (stejná budova, spodní líc nad osou stěny). ' +
    'offset = odsazení od spodního líce (mm, záporné = pod střechou).',
  group: 'Stěna',
  params: S.object(
    {
      wallIds: WALL_IDS,
      roofId: S.id,
      offset: S.number('odsazení vršku od spodního líce střechy (mm)'),
    },
    ['wallIds'],
  ),
  run(model, p) {
    const explicit = p.roofId ? roofOf(model, p.roofId) : null;
    const offset = p.offset ?? 0;
    if (!Number.isFinite(offset) || Math.abs(offset) > 5000) fail('invalid', 'Odsazení musí být do ±5000 mm');
    const walls = p.wallIds.map((id) => {
      const w = wallOf(model, id);
      const roof = explicit ?? roofAboveWall(model, w);
      if (!roof) fail('invalid', `Nad stěnou ${id} není žádná střecha`);
      return { ...w, roofAttach: { roofId: roof.id, offset } };
    });
    return { model: putElements(model, walls) };
  },
});

export const wallDetachRoof = defineCommand<{ wallIds: Id[] }>({
  name: 'wall.detachRoof',
  label: 'Odpojit vršek od střechy',
  description:
    'Odpojí vršek stěn od střechy (Revit Detach Top): stěna se vrátí na svou výšku (rovný vršek podle ' +
    'vazby na podlaží). Stěny bez vazby na střechu se nemění.',
  group: 'Stěna',
  params: S.object({ wallIds: WALL_IDS }, ['wallIds']),
  run(model, p) {
    const walls = p.wallIds
      .map((id) => wallOf(model, id))
      .filter((w) => !!w.roofAttach)
      .map(withoutRoof);
    return { model: putElements(model, walls) };
  },
});

/** Vazby stěn na střechy (vršek, spodek, odpojení) pro registr jádra. */
export const WALL_ROOF_COMMANDS = [
  wallAttachRoof,
  wallAttachRoofBase,
  wallDetachRoof,
  wallSetPlateDetail,
  wallSetRingBeam,
] as const;
