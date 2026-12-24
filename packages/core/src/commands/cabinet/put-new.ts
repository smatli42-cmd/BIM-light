// Založení skříně (revize 2026-12-24, RD-8): skříň, ze které by pod střechou nezbyl žádný dílec, se odmítne.
import { isAboveRoof } from '../../cabinet/above-roof.ts';
import type { Cabinet } from '../../cabinet/types.ts';
import type { Id } from '../../ids/index.ts';
import type { Model } from '../../model/types.ts';
import { fail } from '../types.ts';
import { putCabinet } from './shared.ts';

export const aboveRoofMessage = (name: string): string =>
  `${name} by byla celá nad střechou – sniž výšku nad podlahou nebo zvol jiné místo`;

/** Model beze změny, nebo chyba, když je některá z nových skříní celá nad střechou. */
export function belowRoof(model: Model, ids: readonly Id[]): Model {
  for (const id of ids) {
    const c = model.cabinets[id];
    if (c && isAboveRoof(model, c)) fail('invalid', aboveRoofMessage(c.name));
  }
  return model;
}

export const putNewCabinet = (m: Model, c: Cabinet): Model => belowRoof(putCabinet(m, c), [c.id]);
