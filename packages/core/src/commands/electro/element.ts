// Příkazy elektro prvku (koncepce 3): vložení na líc stěny nebo do bodu (strop, místnost) a úprava
// vlastností (Ardit: Osazení, Rámeček, Značka v půdorysu, Rozvaděč). Každý je jeden krok Zpět.
import type { ElectroElement, ElectroType } from '../../electro/types.ts';
import { withElectroType } from '../../electro/later-types.ts';
import type { Vec2 } from '../../geometry/index.ts';
import type { Id } from '../../ids/index.ts';
import { electroAboveFront } from '../../wall-front/electro.ts';
import { STATUSES, type Status } from '../../model/types.ts';
import { storeyOf } from '../lookup.ts';
import { S } from '../schema.ts';
import { defineCommand, fail } from '../types.ts';
import {
  checkSlots,
  electroOf,
  electroTypeOf,
  GROUP,
  hostFrom,
  NULLABLE,
  PLACEMENT_PROPS,
  putElectro,
  type HostParams,
} from './shared.ts';
import type { BoardSize, SlotLayout, SymbolPlacement } from '../../electro/types.ts';

const STATUS = S.enumOf(STATUSES, 'stav: stávající / bourání / nový');

interface Props extends HostParams {
  mark?: string;
  status?: Status;
  layout?: SlotLayout;
  symbol?: SymbolPlacement;
  height?: number | null;
  slots?: string[] | null;
  board?: Partial<BoardSize> | null;
  length?: number | null;
}

/** Vlastnosti z parametrů; null = zrušit vlastní hodnotu (platí typ). */
function withProps(el: ElectroElement, p: Props): ElectroElement {
  const { height, slots, board, length, ...rest } = el;
  const own = {
    height: ownValue(p.height, height),
    slots: ownValue(p.slots, slots),
    // Zadaná jen část rozměrů: ostatní vlastní zůstanou.
    board: p.board ? { ...board, ...p.board } : ownValue(p.board, board),
    length: ownValue(p.length, length),
  };
  return {
    ...rest,
    ...(own.height !== undefined && { height: own.height }),
    ...(own.slots !== undefined && { slots: own.slots }),
    ...(own.board !== undefined && { board: own.board }),
    ...(own.length !== undefined && { length: own.length }),
    ...(p.mark !== undefined && { mark: p.mark }),
    ...(p.status !== undefined && { status: p.status }),
    ...(p.layout !== undefined && { layout: p.layout }),
    ...(p.symbol !== undefined && { symbol: { ...el.symbol, ...p.symbol } }),
  };
}

/** Vlastní hodnota prvku po úpravě: null ji zruší, vynechaný parametr nechá starou. */
const ownValue = <V>(next: V | null | undefined, old: V | undefined): V | undefined =>
  next === null ? undefined : (next ?? old);

/** Zařízení v podhledu po úpravě v elektru: na stěně nebo s jiným typem ztratí, co patřilo podhledu. */
function keepCeiling(before: ElectroElement, el: ElectroElement, t: ElectroType, p: Props): ElectroElement {
  if (t.family === 'ceiling' && (!before.inCeiling || el.host.kind === 'wall'))
    fail('invalid', `${t.name} patří do podhledu, vloží ji ceiling.addFixture`);
  if (!before.inCeiling) return el;
  const { inCeiling, body, ...rest } = el;
  if (el.host.kind === 'wall') return rest;
  if (typeof p.height === 'number') fail('invalid', 'Výšku zařízení v podhledu určuje úroveň podhledu');
  return { ...rest, ...(inCeiling && { inCeiling }), ...(body && el.typeId === before.typeId && { body }) };
}

export const electroCreate = defineCommand<Props & { typeId: Id; storeyId?: Id }>({
  name: 'electro.create',
  label: 'Elektro prvek',
  description:
    'Vloží elektro prvek (zásuvka, spínač, svítidlo, čidlo, rozvaděč…) typu typeId (electroType.list). Na stěnu: ' +
    'wallId + offset (mm po referenční čáře) a side, nebo wallId + point (bod se promítne na nejbližší líc); ' +
    'značka je kolmo k líci a jde se stěnou. Na strop / do místnosti: storeyId + point (+ angle). Výška osy ' +
    'height (mm nad podlahou, chybí = výchozí výška typu; popisek výšky se kreslí jen při odlišné výšce), ' +
    'mark = označení (Z1, S2a), slots = rámeček, symbol = velikost a odsazení značky, board / length.',
  group: GROUP,
  params: S.object(
    {
      typeId: S.id,
      storeyId: S.id,
      ...PLACEMENT_PROPS,
      status: STATUS,
      ...NULLABLE,
    },
    ['typeId'],
  ),
  run(input, p, ctx) {
    const model = withElectroType(input, p.typeId);
    const t = electroTypeOf(model, p.typeId);
    checkSlots(t, p.slots);
    if (t.family === 'ceiling') fail('invalid', `${t.name} patří do podhledu, vloží ji ceiling.addFixture`);
    if (p.wallId === undefined && p.storeyId === undefined)
      fail('invalid', 'Prvek mimo stěnu potřebuje storeyId');
    const blank: ElectroElement = {
      id: ctx.newId(),
      ifcClass: t.ifcClass,
      category: 'electrical',
      discipline: 'electrical',
      status: 'new',
      variant: ctx.variant,
      storeyId: p.storeyId ? storeyOf(model, p.storeyId).id : '',
      typeId: t.id,
      host: { kind: 'free', point: { x: 0, y: 0 }, angle: 0 },
      mark: '',
    };
    const el = electroAboveFront(model, withProps(hostFrom(model, blank, p), p));
    return { model: putElectro(model, [el]), created: [el.id] };
  },
});

export const electroUpdate = defineCommand<Props & { elementId: Id; typeId?: Id }>({
  name: 'electro.update',
  label: 'Upravit elektro prvek',
  description:
    'Změní elektro prvek: typ (typeId), hostitele a polohu (wallId + offset / side / point, nebo point + angle ' +
    'pro volný prvek; bez wallId a s point se prvek odpojí od stěny), výšku (null = podle typu), označení, ' +
    'stav, rámeček (slots, layout), značku v půdorysu (symbol: size, along, out, rotation), rozvaděč, délku.',
  group: GROUP,
  params: S.object({ elementId: S.id, typeId: S.id, ...PLACEMENT_PROPS, status: STATUS, ...NULLABLE }, [
    'elementId',
  ]),
  run(input, p) {
    const model = p.typeId ? withElectroType(input, p.typeId) : input;
    const before = electroOf(model, p.elementId);
    const t = electroTypeOf(model, p.typeId ?? before.typeId);
    let el: ElectroElement = { ...before, typeId: t.id, ifcClass: t.ifcClass };
    const h = before.host;
    if (p.wallId !== undefined || p.point !== undefined) el = hostFrom(model, el, p);
    else if (h.kind === 'wall' && (p.offset !== undefined || p.side !== undefined))
      el = hostFrom(model, el, { wallId: h.wallId, offset: p.offset ?? h.offset, side: p.side ?? h.side });
    else if (h.kind === 'free' && p.angle !== undefined) el = { ...el, host: { ...h, angle: p.angle } };
    el = withProps(el, p);
    if (el.slots && t.symbol.kind !== 'glyphs') el = withProps(el, { slots: null });
    checkSlots(t, p.slots);
    return { model: putElectro(model, [electroAboveFront(model, keepCeiling(before, el, t, p))]) };
  },
});

/** Posun bodu volného prvku (pomůcka pro electro.move). */
export const shiftPoint = (p: Vec2, d: Vec2): Vec2 => ({ x: p.x + d.x, y: p.y + d.y });
