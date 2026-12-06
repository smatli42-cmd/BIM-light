// Příkaz stair.setFootprint (navrh-schodiste-2 část 3, etapa K1a): změna stopy – celá řada zón, nebo jedna
// zóna (okraje ramene, obrys podesty, délka přímého ramene od pevného konce). Stopa je pevná: nic dalšího se
// samo neposune, dělení stupňů se přepočítá a co nevyjde, ohlásí `stair.check` s návrhem opravy.
import type { Vec2 } from '../../geometry/index.ts';
import type { Id } from '../../ids/index.ts';
import { resizeFlight } from '../../stair/footprint-edit.ts';
import type { StairZone } from '../../stair/footprint.ts';
import { S } from '../schema.ts';
import { defineCommand, fail } from '../types.ts';
import { withZones, ZONES_SCHEMA } from './intent.ts';
import { checkStair, GROUP, stairOf } from './shared.ts';

interface Params {
  stairId: Id;
  zones?: StairZone[];
  zone?: number;
  left?: Vec2[];
  right?: Vec2[];
  outline?: Vec2[] | 'auto';
  length?: number;
  keep?: 'start' | 'end';
}

const pts = { type: 'array', items: S.point, minItems: 2 } as const;

/** Jedna zóna stopy po úpravě. */
function editZone(z: StairZone, p: Params): StairZone {
  if (z.kind === 'landing') {
    if (p.outline === undefined) fail('invalid-params', 'Zóna je podesta – zadejte outline');
    return { ...z, outline: p.outline };
  }
  if (p.length !== undefined) {
    const r = resizeFlight(z, p.length, p.keep ?? 'start');
    if (typeof r === 'string') fail('invalid', r);
    return r;
  }
  if (!p.left || !p.right) fail('invalid-params', 'Zóna je rameno – zadejte left a right, nebo length');
  return { ...z, left: p.left, right: p.right };
}

export const stairSetFootprint = defineCommand<Params>({
  name: 'stair.setFootprint',
  label: 'Stopa schodiště',
  description:
    'Změní stopu schodiště stairId. Buď celou: zones (řada zón od nástupu k výstupu), nebo jednu zónu zone ' +
    '(pořadí od 1): rameni left + right (okraje), nebo length (délka přímého ramene v mm; keep = který ' +
    'konec zůstane na místě: start – výchozí – nebo end), podestě outline (body, nebo "auto"). Stopa je ' +
    'pevná: ostatní zóny se nepohnou, stupně se v zónách přepočítají (b = délka zóny / počet stupnic) a co ' +
    'nevyjde, vrátí stair.check s opravami. Příklady: {stairId, zone: 1, length: 2200} · {stairId, zone: 2, ' +
    'outline: "auto"} · {stairId, zones: [{kind: "flight", left: [...], right: [...]}, ...]}.',
  group: GROUP,
  params: S.object(
    {
      stairId: S.id,
      zones: ZONES_SCHEMA,
      zone: { type: 'integer', minimum: 1, description: 'pořadí zóny ve stopě od 1 (stair.get › zones)' },
      left: { ...pts, description: 'levý okraj ramene ve směru výstupu' },
      right: { ...pts, description: 'pravý okraj ramene ve směru výstupu' },
      outline: {
        oneOf: [{ ...pts, minItems: 3 }, S.enumOf(['auto'], 'plocha mezi rameny')],
        description: 'obrys podesty',
      },
      length: S.number('délka přímého ramene (mm)', { exclusiveMinimum: 0 }),
      keep: S.enumOf(['start', 'end'], 'konec ramene, který zůstane na místě (výchozí start)'),
    },
    ['stairId'],
  ),
  run(model, p) {
    const old = stairOf(model, p.stairId);
    let zones: StairZone[];
    if (p.zones) zones = p.zones;
    else {
      const i = (p.zone ?? 0) - 1;
      const z = old.footprint[i] ?? fail('invalid-params', `Zóna ${p.zone} neexistuje (stair.get › zones)`);
      zones = old.footprint.map((x, k) => (k === i ? editZone(z, p) : x));
    }
    const s = checkStair(model, withZones(old, zones));
    return { model: { ...model, stairs: { ...model.stairs, [s.id]: s } } };
  },
});
