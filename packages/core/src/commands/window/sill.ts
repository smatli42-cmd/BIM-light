// Tvar parapetů okna v obloukové stěně (připomínka uživatele 2026-11-30): rovný, nebo podle stěny –
// vnitřní i vnější zvlášť. Údaj instance (výplně otvoru); u přímé stěny se nic nemění.
import type { Id } from '../../ids/index.ts';
import { putOpenings } from '../../model/update.ts';
import { SILL_SHAPES, type SillShape } from '../../window/sill.ts';
import { OPENING_IDS, openingOf } from '../opening/shared.ts';
import { S } from '../schema.ts';
import { defineCommand, fail } from '../types.ts';

const SHAPE = (side: string) =>
  S.enumOf(SILL_SHAPES, `${side} parapet: straight = rovný (na tětivě), wall = podle oblouku stěny`);

export const openingSetSillShape = defineCommand<{ openingIds: Id[]; inner?: SillShape; outer?: SillShape }>({
  name: 'opening.setSillShape',
  label: 'Tvar parapetu',
  description:
    'Tvar parapetů okna v obloukové stěně: inner = vnitřní, outer = vnější; straight = rovný na tětivě ' +
    '(přesah od líce v nejvzdálenějším bodě), wall = podle stěny (soustředný s obloukem, stejný přesah).',
  group: 'Okno',
  params: S.object({ openingIds: OPENING_IDS, inner: SHAPE('vnitřní'), outer: SHAPE('vnější') }, [
    'openingIds',
  ]),
  run(model, p) {
    if (!p.inner && !p.outer)
      return fail('invalid', 'Zadej tvar vnitřního (inner) nebo vnějšího (outer) parapetu');
    const ops = p.openingIds.map((id) => {
      const o = openingOf(model, id);
      if (!o.fill) return fail('invalid', 'Otvor nemá okno');
      const sillShape = {
        ...o.fill.sillShape,
        ...(p.inner ? { inner: p.inner } : {}),
        ...(p.outer ? { outer: p.outer } : {}),
      };
      return { ...o, fill: { ...o.fill, sillShape } };
    });
    return { model: putOpenings(model, ops) };
  },
});
