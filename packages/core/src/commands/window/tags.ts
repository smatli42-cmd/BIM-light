// Označení oken a dveří a poloha popisky (pokyn uživatele 2026-11-30): přepis označení s kontrolou
// duplicit, hromadné přečíslování (O01…, D01…) a posun popisky (kroužku) – stejně myší i pro AI.
import type { Id } from '../../ids/index.ts';
import { putOpenings } from '../../model/update.ts';
import type { Opening } from '../../opening/types.ts';
import { allTags, fillKind, formatTag } from '../../window/tags.ts';
import type { OpeningFill, WindowKind } from '../../window/types.ts';
import { OPENING_IDS, openingOf } from '../opening/shared.ts';
import { S } from '../schema.ts';
import { defineCommand, fail } from '../types.ts';

export const openingSetTag = defineCommand<{ openingId: Id; tag: string | null }>({
  name: 'opening.setTag',
  label: 'Označení okna / dveří',
  description:
    'Přepíše označení okna / dveří v popisce (např. O05, D12). Stejné označení u jiného okna / dveří se ' +
    'odmítne. null = zpět automaticky (nejmenší volné číslo podle pořadí).',
  group: 'Okno',
  params: S.object({ openingId: S.id, tag: { oneOf: [{ type: 'string' }, { type: 'null' }] } }, [
    'openingId',
    'tag',
  ]),
  run(model, p) {
    const o = openingOf(model, p.openingId);
    if (!o.fill) return fail('invalid', 'Otvor nemá okno ani dveře');
    const tag = p.tag?.trim() ?? null;
    if (tag === '') return fail('invalid', 'Označení nesmí být prázdné');
    const { tag: _old, ...fill } = o.fill;
    if (tag) {
      const tags = allTags(model);
      const clash = [...tags].find(([id, t]) => id !== o.id && t.toLowerCase() === tag.toLowerCase());
      if (clash) return fail('invalid', `Označení ${tag} už má jiné okno / dveře`);
    }
    return { model: putOpenings(model, [{ ...o, fill: tag ? { ...fill, tag } : fill }]) };
  },
});

/** Pořadí pro přečíslování: podle přidání, nebo podle polohy (podlaží, zleva doprava, shora dolů). */
function ordered(
  model: Parameters<typeof allTags>[0],
  ops: Opening[],
  order: 'added' | 'position',
): Opening[] {
  if (order === 'added') return ops;
  const at = (o: Opening) => {
    const w = model.elements[o.hostId];
    const a = w?.category === 'wall' ? w.path.start : { x: 0, y: 0 };
    return { z: model.storeys[o.storeyId]?.elevation ?? 0, x: a.x + o.offset, y: -a.y };
  };
  return [...ops].sort((a, b) => at(a).z - at(b).z || at(a).y - at(b).y || at(a).x - at(b).x);
}

export const openingRenumberTags = defineCommand<{
  kind: WindowKind;
  order?: 'added' | 'position';
  start?: number;
}>({
  name: 'opening.renumberTags',
  label: 'Přečíslovat okna / dveře',
  description:
    'Hromadně přečísluje označení všech oken (kind = window: O01, O02…) nebo dveří (door: D01…) od čísla ' +
    'start (výchozí 1) v pořadí přidání (order = added, výchozí) nebo podle polohy (position: podlaží, ' +
    'shora dolů, zleva doprava). Ruční označení se přepíšou.',
  group: 'Okno',
  params: S.object(
    {
      kind: S.enumOf(['window', 'door'], 'okna / dveře'),
      order: S.enumOf(['added', 'position'], 'pořadí'),
      start: S.number('první číslo', { minimum: 0 }),
    },
    ['kind'],
  ),
  run(model, p) {
    const ops = Object.values(model.openings).filter((o) => fillKind(model, o) === p.kind && o.fill);
    let n = p.start ?? 1;
    const next = ordered(model, ops, p.order ?? 'added').map((o) => ({
      ...o,
      fill: { ...(o.fill as NonNullable<Opening['fill']>), tag: formatTag(p.kind, n++) },
    }));
    return { model: putOpenings(model, next) };
  },
});

export const openingSetTagOffset = defineCommand<{
  openingIds: Id[];
  offset: { x: number; y: number } | null;
}>({
  name: 'opening.setTagOffset',
  label: 'Posunout popisku okna / dveří',
  description:
    'Posune popisku (kroužek s označením) okna / dveří v půdorysu: offset = posun od výchozí polohy (mm, ' +
    'popiska jde s oknem); null = výchozí poloha před vnějším lícem v ose okna. Platí i pro popis střešního okna.',
  group: 'Okno',
  params: S.object(
    { openingIds: OPENING_IDS, offset: { oneOf: [S.point, { type: 'null' }], description: 'posun (mm)' } },
    ['openingIds', 'offset'],
  ),
  run(model, p) {
    const moved = <T extends { readonly fill?: OpeningFill }>(o: T): T => {
      if (!o.fill) return fail('invalid', 'Otvor nemá okno ani dveře');
      const { tagOffset: _old, ...fill } = o.fill;
      return { ...o, fill: p.offset ? { ...fill, tagOffset: { x: p.offset.x, y: p.offset.y } } : fill };
    };
    const roof = p.openingIds.flatMap((id) => model.slabOpenings[id] ?? []).map(moved);
    const ops = p.openingIds.filter((id) => !model.slabOpenings[id]).map((id) => moved(openingOf(model, id)));
    const slabOpenings = { ...model.slabOpenings, ...Object.fromEntries(roof.map((o) => [o.id, o])) };
    return { model: putOpenings(roof.length ? { ...model, slabOpenings } : model, ops) };
  },
});

export const TAG_COMMANDS = [openingSetTag, openingRenumberTags, openingSetTagOffset] as const;
