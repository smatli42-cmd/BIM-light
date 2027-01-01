// Příkaz: zeď pod pozednicí po vrstvách (docs/navrh-podkrovi-detaily.md 1). Výchozí podoba se neukládá, na zdi je
// jen odchylka od ní.
import type { Id } from '../../ids/index.ts';
import { putElements } from '../../model/update.ts';
import type { Wall, WallPlateDetail } from '../../wall/types.ts';
import { wallOf } from '../lookup.ts';
import { S } from '../schema.ts';
import { defineCommand, fail } from '../types.ts';
import { WALL_IDS } from './shared.ts';

interface PlateDetailParams {
  readonly wallIds: Id[];
  readonly core?: 'flat' | 'slope';
  readonly outer?: 'sheathing' | 'rafters';
  readonly fill?: boolean;
}

function changed(w: Wall, p: PlateDetailParams): Wall {
  const { plateDetail: old = {}, ...rest } = w;
  const core = p.core ? p.core === 'slope' : old.core === 'slope';
  const outer = p.outer ? p.outer === 'rafters' : old.outer === 'rafters';
  const empty = p.fill === undefined ? old.fill === false : !p.fill;
  const next: WallPlateDetail = {
    ...(core ? { core: 'slope' as const } : {}),
    ...(outer ? { outer: 'rafters' as const } : {}),
    ...(empty ? { fill: false as const } : {}),
  };
  return Object.keys(next).length ? { ...rest, plateDetail: next } : rest;
}

export const wallSetPlateDetail = defineCommand<PlateDetailParams>({
  name: 'wall.setPlateDetail',
  label: 'Zeď pod pozednicí',
  description:
    'Jak zeď připojená ke střeše končí u pozednice. Výchozí: nosná vrstva končí rovně pod pozednicí v celé své ' +
    'šířce (core flat), vrstvy vně nosné jdou pod bednění (outer sheathing) a místo kolem pozednice vyplní izolace ' +
    '(fill true). core slope = nosná vrstva jde vedle pozednice ke sklonu a všechny vrstvy končí pod krokvemi, bez ' +
    'výplně. outer rafters = vrstvy vně nosné končí pod krokvemi. fill false = bez výplně. Vynechaná volba zůstane. ' +
    'Na zeď bez pozednice nemá vliv.',
  group: 'Stěna',
  params: S.object(
    {
      wallIds: WALL_IDS,
      core: S.enumOf(['flat', 'slope'], 'nosná vrstva: flat = rovně pod pozednicí, slope = ke sklonu'),
      outer: S.enumOf(
        ['sheathing', 'rafters'],
        'vrstvy vně nosné: sheathing = pod bednění, rafters = pod krokve',
      ),
      fill: { type: 'boolean', description: 'výplň kolem pozednice izolací' },
    },
    ['wallIds'],
  ),
  run(model, p) {
    if (p.core === undefined && p.outer === undefined && p.fill === undefined)
      fail('invalid', 'Zadej aspoň jednu volbu: core, outer nebo fill');
    return {
      model: putElements(
        model,
        p.wallIds.map((id) => changed(wallOf(model, id), p)),
      ),
    };
  },
});
