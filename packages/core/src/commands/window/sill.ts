// Údaje instance okna (připomínky uživatele 2026-11-30): tvar parapetů v obloukové stěně (rovný / podle
// stěny, vnitřní i vnější zvlášť) a přetažení zateplení přes rám (přepis typu).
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

export const openingSetInsulationOverlap = defineCommand<{ openingIds: Id[]; overlap: number | null }>({
  name: 'opening.setInsulationOverlap',
  label: 'Přetažení zateplení přes rám',
  description:
    'Jen u těchto oken / dveří: o kolik se vnější zateplení stěny přetáhne přes rám na stranách (mm, česká ' +
    'praxe ETICS 20–30, 0 = bez). null = podle typu (výchozí 30). Nahoře platí totéž, když nemá vlastní míru ' +
    '(opening.setReveal overlapTop). Platí ve stěně s vnější izolační vrstvou.',
  group: 'Okno',
  params: S.object(
    {
      openingIds: OPENING_IDS,
      overlap: { oneOf: [{ type: 'number', minimum: 0 }, { type: 'null' }], description: 'přetažení (mm)' },
    },
    ['openingIds', 'overlap'],
  ),
  run(model, p) {
    const ops = p.openingIds.map((id) => {
      const o = openingOf(model, id);
      if (!o.fill) return fail('invalid', 'Otvor nemá okno ani dveře');
      const { insulationOverlap: _old, ...fill } = o.fill;
      return { ...o, fill: p.overlap === null ? fill : { ...fill, insulationOverlap: p.overlap } };
    });
    return { model: putOpenings(model, ops) };
  },
});
