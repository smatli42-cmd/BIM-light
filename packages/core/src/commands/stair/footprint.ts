// Příkaz stair.setFootprint (navrh-schodiste-2 část 3, etapa K1a): změna stopy – celá řada zón, nebo jedna
// zóna (okraje ramene, obrys podesty, délka přímého ramene od pevného konce). Stopa je pevná: nic dalšího se
// samo neposune, dělení stupňů se přepočítá a co nevyjde, ohlásí `stair.check` s návrhem opravy.
import type { Vec2 } from '../../geometry/index.ts';
import type { Id } from '../../ids/index.ts';
import { resizeFlight } from '../../stair/footprint-edit.ts';
import { lostTurnPins, setTurnKind, type TurnKind } from '../../stair/footprint-turn.ts';
import { isArcFlight, type StairZone } from '../../stair/footprint.ts';
import { resizeArc } from '../../stair/footprint-grips-arc.ts';
import { shiftStair } from '../../stair/transform-map.ts';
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
  turn?: number;
  as?: TurnKind;
  move?: Vec2;
  sweep?: number;
  inner?: number;
  outer?: number;
}

const pts = { type: 'array', items: S.point, minItems: 2 } as const;

/** Jedna zóna stopy po úpravě. */
function editZone(z: StairZone, p: Params): StairZone {
  if (z.kind === 'landing') {
    if (p.outline === undefined) fail('invalid-params', 'Zóna je podesta – zadejte outline');
    return { ...z, outline: p.outline };
  }
  if (p.sweep !== undefined || p.inner !== undefined || p.outer !== undefined) {
    if (!isArcFlight(z)) fail('invalid', 'sweep, inner a outer jdou zadat jen rameni po oblouku (arc)');
    return resizeArc(z, { sweep: p.sweep, inner: p.inner, outer: p.outer });
  }
  if (p.length !== undefined) {
    const r = resizeFlight(z, p.length, p.keep ?? 'start');
    if (typeof r === 'string') fail('invalid', r);
    return r;
  }
  if (!p.left || !p.right) fail('invalid-params', 'Zóna je rameno – zadejte left a right, nebo length');
  if (isArcFlight(z))
    fail(
      'invalid',
      'Rameno po oblouku: konce se počítají ze středu a úhlu – zadejte sweep, inner nebo outer',
    );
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
    'nevyjde, vrátí stair.check s opravami. Nebo lom turn (pořadí od 1, stair.get › turns) přepne as = ' +
    '"landing" (podesta) / "winders" (zabíhavé stupně – ramena a podesta se sloučí v jednu zónu). Příklady: ' +
    '{stairId, zone: 1, length: 2200} · {stairId, zone: 2, outline: "auto"} · {stairId, turn: 1, as: ' +
    '"winders"} · {stairId, zones: [{kind: "flight", left: [...], right: [...]}, ...]}. Nebo move {x, y} = ' +
    'posun celého schodiště v půdorysu (mm) i s výjimkami stupňů a sloupky – opravy kolize se stěnou a dveřmi. ' +
    'Rameno po oblouku (zóna s arc): sweep = středový úhel, inner / outer = vnitřní / vnější poloměr – začátek ' +
    'a střed zůstanou ({stairId, zone: 1, sweep: 270} · {stairId, zone: 1, inner: 600}).',
  group: GROUP,
  examples: [
    { stairId: 'STAIR_ID', zone: 1, length: 2200 },
    { stairId: 'STAIR_ID', move: { x: 0, y: 120 } },
    { stairId: 'STAIR_ID', turn: 1, as: 'winders' },
    { stairId: 'STAIR_ID', zone: 1, sweep: 270 },
  ],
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
      turn: { type: 'integer', minimum: 1, description: 'pořadí lomu od 1 (stair.get › turns)' },
      as: S.enumOf(['landing', 'winders'], 'lom jako podesta / zabíhavé stupně'),
      move: { ...S.point, description: 'posun celého schodiště v půdorysu (mm)' },
      sweep: S.number('rameno po oblouku: středový úhel (°, bez znaménka – směr otáčení zůstane)', {
        exclusiveMinimum: 0,
        maximum: 720,
      }),
      inner: S.number('rameno po oblouku: vnitřní poloměr (mm)', { minimum: 20 }),
      outer: S.number('rameno po oblouku: vnější poloměr (mm)', { exclusiveMinimum: 20 }),
    },
    ['stairId'],
  ),
  run(model, p) {
    const old = stairOf(model, p.stairId);
    if (p.move) {
      const other = (['zones', 'zone', 'turn', 'length', 'outline', 'left', 'right'] as const).filter(
        (k) => p[k] !== undefined,
      );
      if (other.length)
        fail('invalid-params', `move posouvá celé schodiště – nezadávejte s ním ${other.join(', ')}`);
      const s = checkStair(model, shiftStair(old, p.move));
      return { model: { ...model, stairs: { ...model.stairs, [s.id]: s } } };
    }
    let zones: StairZone[];
    let lost: string | null = null;
    if (p.zones) zones = p.zones;
    else if (p.turn !== undefined) {
      if (!p.as) fail('invalid-params', 'U lomu zadejte as: "landing" nebo "winders"');
      const r = setTurnKind(old.footprint, p.turn, p.as);
      if (typeof r === 'string') fail('invalid', r);
      zones = r;
      lost = lostTurnPins(old.footprint, p.turn, r);
    } else {
      const i = (p.zone ?? 0) - 1;
      const z = old.footprint[i] ?? fail('invalid-params', `Zóna ${p.zone} neexistuje (stair.get › zones)`);
      zones = old.footprint.map((x, k) => (k === i ? editZone(z, p) : x));
    }
    const s = checkStair(model, withZones(old, zones));
    return {
      model: { ...model, stairs: { ...model.stairs, [s.id]: s } },
      ...(lost && { notes: [lost] }),
    };
  },
});
