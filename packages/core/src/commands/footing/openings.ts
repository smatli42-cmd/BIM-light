// Prostupy pasem (návrh základů 3.9): přidat, upravit, odebrat. Prostup je otvor v pasu, jde s ním a drží vzdálenost
// od jeho začátku.
import { freeMark, withAlong } from '../../footing/along.ts';
import { solvedFooting, soleOf, stripExtentOf, type FootingSolved } from '../../footing/foundation.ts';
import { FOOTING_OPENING_SIZE, type FootingOpening } from '../../footing/types.ts';
import type { Id } from '../../ids/index.ts';
import type { Model } from '../../model/types.ts';
import { S } from '../schema.ts';
import { defineCommand, fail } from '../types.ts';
import { GROUP, putFootings } from './shared.ts';
import { stripOf } from './steps.ts';

type Shape = FootingOpening['shape'];
interface Fields {
  shape?: Shape;
  at?: number;
  width?: number;
  height?: number;
  bottom?: number;
  mark?: string;
  name?: string;
  discipline?: string;
}

const mm = (v: number) => String(Math.round(v)).replace('-', '−');

/** Prostup musí ležet v pasu; blízko spáry, rohu nebo odskoku smí, jen na to upozorní kontrola. */
function checkInside(m: Model, s: FootingSolved, o: FootingOpening): void {
  const length = stripExtentOf(m, s)?.length ?? 0;
  if (o.at - o.width / 2 < 0 || o.at + o.width / 2 > length)
    fail(
      'invalid',
      `Osa prostupu musí být ${mm(o.width / 2)} až ${mm(length - o.width / 2)} mm od začátku pasu`,
    );
  const [low, high] = [soleOf(s).low - s.floor, s.range.top - s.floor];
  if (o.bottom < low - 0.5 || o.bottom + o.height > high + 0.5)
    fail('invalid', `Prostup musí ležet v pasu: výšky ${mm(low)} až ${mm(high)} od podlahy`);
  const other = s.footing.openings?.find(
    (x) =>
      x.id !== o.id &&
      Math.abs(x.at - o.at) < (x.width + o.width) / 2 - 0.5 &&
      x.bottom < o.bottom + o.height - 0.5 &&
      x.bottom + x.height > o.bottom + 0.5,
  );
  if (other) fail('invalid', `Prostup se překrývá s prostupem ${other.mark}`);
}

/** Prostup po úpravě; kruh má výšku stejnou jako šířku, prázdný text údaj smaže. */
function changed(old: FootingOpening, p: Fields): FootingOpening {
  const shape = p.shape ?? old.shape;
  const width = p.width ?? (shape === 'circle' ? (p.height ?? old.width) : old.width);
  const text = (next: string | undefined, now?: string) =>
    next === undefined ? now : next.trim() || undefined;
  const [name, discipline] = [text(p.name, old.name), text(p.discipline, old.discipline)];
  return {
    id: old.id,
    shape,
    at: p.at ?? old.at,
    width,
    height: shape === 'circle' ? width : (p.height ?? old.height),
    bottom: p.bottom ?? old.bottom,
    mark: p.mark?.trim() || old.mark,
    ...(name && { name }),
    ...(discipline && { discipline }),
  };
}

function withOpenings(m: Model, s: FootingSolved, list: readonly FootingOpening[]): Model {
  return putFootings(m, [withAlong(s.footing, s.footing.steps ?? [], list)]);
}

/** Prostup, který by nic nevyřízl (celý v části, kterou drží jiný pas), je omyl. */
function checkCuts(m: Model, footingId: Id, openingId: Id): Model {
  const o = solvedFooting(m, footingId)?.openings.find((x) => x.opening.id === openingId);
  if (!o || o.volume <= 0)
    fail('invalid', 'V tomto místě pas nic nemá: prostup dej do pasu, který jím opravdu prochází');
  return m;
}

const SIZE = { minimum: FOOTING_OPENING_SIZE.min, maximum: FOOTING_OPENING_SIZE.max };
const FOOTING_ID = { type: 'string' as const, description: 'pas (foundation.list)' };
const OPENING_ID = { type: 'string' as const, description: 'prostup (foundation.list, openings)' };
const FIELDS = {
  shape: S.enumOf(['rect', 'circle'], 'rect = obdélník (výchozí), circle = kruh (width = průměr)'),
  at: S.number('osa prostupu od začátku pasu (mm)', { minimum: 0 }),
  width: S.number('šířka po délce pasu, u kruhu průměr (mm)', SIZE),
  height: S.number('výška (mm); chybí = stejná jako šířka', SIZE),
  bottom: S.number('dno od podlahy podlaží (mm, dolů záporně)'),
  mark: { type: 'string' as const, description: 'označení; chybí = další volné PR1, PR2…' },
  name: { type: 'string' as const, description: 'co prostupem vede, např. „kanalizace DN 125“' },
  discipline: { type: 'string' as const, description: 'profese, např. „ZTI“' },
};

export const footingAddOpening = defineCommand<
  Fields & { footingId: Id; at: number; width: number; bottom: number }
>({
  name: 'footing.addOpening',
  label: 'Prostup základem',
  description:
    'Udělá v pasu prostup pro potrubí (otvor přes celou šířku): at = osa od začátku pasu, width × height, bottom = dno ' +
    'od podlahy podlaží, mark (PR1), name = co jím vede, discipline = profese. Beton se odečte, prostup jde s pasem. ' +
    'Statiku prostupu posoudí statik; blízko spáry, rohu nebo odskoku upozorní model.check.',
  group: GROUP,
  examples: [
    { footingId: 'FOOTING_ID', at: 9600, width: 250, height: 250, bottom: -1150, name: 'kanalizace DN 125' },
    { footingId: 'FOOTING_ID', at: 2000, shape: 'circle', width: 160, bottom: -900 },
  ],
  params: S.object({ footingId: FOOTING_ID, ...FIELDS }, ['footingId', 'at', 'width', 'bottom']),
  run(model, p, ctx) {
    const s = stripOf(model, p.footingId);
    const { at, width, bottom } = p;
    const bare = { id: ctx.newId(), shape: 'rect' as const, at, width, height: width, bottom };
    const o = changed({ ...bare, mark: freeMark(Object.values(model.footings)) }, p);
    checkInside(model, s, o);
    const next = withOpenings(model, s, [...(s.footing.openings ?? []), o]);
    return { model: checkCuts(next, p.footingId, o.id), created: [o.id] };
  },
});

export const footingUpdateOpening = defineCommand<Fields & { footingId: Id; openingId: Id }>({
  name: 'footing.updateOpening',
  label: 'Upravit prostup',
  description: 'Změní prostup pasu; neuvedené hodnoty zůstanou, prázdný name nebo discipline údaj smaže.',
  group: GROUP,
  examples: [{ footingId: 'FOOTING_ID', openingId: 'OPENING_ID', at: 9800 }],
  params: S.object({ footingId: FOOTING_ID, openingId: OPENING_ID, ...FIELDS }, ['footingId', 'openingId']),
  run(model, p) {
    const s = stripOf(model, p.footingId);
    const old = openingOf(s, p.openingId);
    const o = changed(old, p);
    // Název nebo označení jde opravit i u prostupu, který po zkrácení stěny leží mimo pas.
    const moved = [p.shape, p.at, p.width, p.height, p.bottom].some((x) => x !== undefined);
    if (moved) checkInside(model, s, o);
    const list = (s.footing.openings ?? []).map((x) => (x === old ? o : x));
    const next = withOpenings(model, s, list);
    return { model: moved ? checkCuts(next, p.footingId, o.id) : next };
  },
});

export const footingRemoveOpening = defineCommand<{ footingId: Id; openingId: Id }>({
  name: 'footing.removeOpening',
  label: 'Odebrat prostup',
  description: 'Odebere prostup; pas se v tom místě zase zaplní.',
  group: GROUP,
  params: S.object({ footingId: FOOTING_ID, openingId: OPENING_ID }, ['footingId', 'openingId']),
  run(model, p) {
    const s = stripOf(model, p.footingId);
    const gone = openingOf(s, p.openingId);
    return { model: withOpenings(model, s, s.footing.openings?.filter((x) => x !== gone) ?? []) };
  },
});

function openingOf(s: FootingSolved, id: Id): FootingOpening {
  return s.footing.openings?.find((x) => x.id === id) ?? fail('not-found', `Prostup ${id} pas nemá`);
}
