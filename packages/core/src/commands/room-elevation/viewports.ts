// Příkazy výřezů výkresu obkladu (fronta PR1210-2, základy 6, 15; Revit / Archicad: výřez na listu jde
// přetáhnout): posun jednoho výřezu (pohled na stěnu, podlaha, strop, legenda, orientační půdorys)
// a návrat k automatickému rozmístění. Ukládá se jen posun od automatické polohy (`RoomElevation.offsets`).
import type { Vec2 } from '../../geometry/index.ts';
import type { Id } from '../../ids/index.ts';
import type { Model } from '../../model/types.ts';
import { roomElevationViewports } from '../../room-elevation/draw.ts';
import type { RoomElevation } from '../../room-elevation/types.ts';
import { isHidden } from '../../room-elevation/viewports.ts';
import { S } from '../schema.ts';
import { defineCommand, fail } from '../types.ts';
import { roomElevationOf } from './room-elevation.ts';

const put = (m: Model, e: RoomElevation): Model => ({
  ...m,
  roomElevations: { ...m.roomElevations, [e.id]: e },
});

/** Pohled bez `offsets` (automatické rozmístění). */
function withoutOffsets(e: RoomElevation): RoomElevation {
  const { offsets: _drop, ...rest } = e;
  return rest;
}

type MoveParams = { roomElevationId: Id; key: string; by: Vec2 };

export const roomElevationMoveViewport = defineCommand<MoveParams>({
  name: 'roomElevation.moveViewport',
  label: 'Posunout výřez výkresu',
  description:
    'Posune jeden výřez výkresu obkladu (pohled na stěnu, podlahu, strop, legendu nebo orientační půdorys) ' +
    'o by = {x, y} mm výkresu (x doprava, y nahoru; mm na papíře × měřítko). key = klíč výřezu z dotazu ' +
    'roomElevation.viewports (klíč panelu, "legend", "plan"). Posun se sčítá s dřívějším; ' +
    'roomElevation.resetLayout vrátí automatické rozmístění.',
  group: 'Povrchy',
  params: S.object(
    { roomElevationId: S.id, key: { type: 'string', description: 'klíč výřezu' }, by: S.point },
    ['roomElevationId', 'key', 'by'],
  ),
  run(model, p) {
    const e = roomElevationOf(model, p.roomElevationId);
    // Klíč s uloženým posunem platí vždy (výřez, jehož kresba zrovna selhala, jde vrátit zpět).
    const known =
      e.offsets?.[p.key] !== undefined || roomElevationViewports(model, e.id).some((v) => v.key === p.key);
    if (!known) fail('invalid', `Výkres ${e.id} nemá výřez „${p.key}“ (seznam: roomElevation.viewports)`);
    // Skrytý výřez (VO4) se neposouvá: posun by nikdo neviděl. Uložený posun mu zůstane pro návrat.
    if (isHidden(e, p.key)) fail('invalid', `Výřez „${p.key}“ je odebraný z výkresu (vrátí ho hidden)`);
    if (!Number.isFinite(p.by.x) || !Number.isFinite(p.by.y)) fail('invalid', 'Posun musí být číslo');
    const old = e.offsets?.[p.key] ?? { x: 0, y: 0 };
    const next = { x: old.x + p.by.x, y: old.y + p.by.y };
    const rest = Object.fromEntries(Object.entries(e.offsets ?? {}).filter(([k]) => k !== p.key));
    const offsets = Math.abs(next.x) < 1e-6 && Math.abs(next.y) < 1e-6 ? rest : { ...rest, [p.key]: next };
    const base = withoutOffsets(e);
    return { model: put(model, Object.keys(offsets).length ? { ...base, offsets } : base) };
  },
});

export const roomElevationResetLayout = defineCommand<{ roomElevationId: Id }>({
  name: 'roomElevation.resetLayout',
  label: 'Rozmístit znovu automaticky',
  description:
    'Vrátí všechny výřezy výkresu obkladu (pohledy, legendu, orientační půdorys) na automatické rozmístění ' +
    '(smaže ruční posuny z roomElevation.moveViewport).',
  group: 'Povrchy',
  params: S.object({ roomElevationId: S.id }, ['roomElevationId']),
  run(model, p) {
    const e = roomElevationOf(model, p.roomElevationId);
    if (!e.offsets) fail('invalid', 'Výkres už je rozmístěný automaticky');
    return { model: put(model, withoutOffsets(e)) };
  },
});

export const ROOM_ELEVATION_VIEWPORT_COMMANDS = [
  roomElevationMoveViewport,
  roomElevationResetLayout,
] as const;
