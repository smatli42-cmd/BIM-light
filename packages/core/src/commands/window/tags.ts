// Označení oken a dveří a poloha popisky (pokyn uživatele 2026-11-30): přepis označení s kontrolou
// duplicit, hromadné přečíslování (O01…, D01…) a posun popisky (kroužku) – stejně myší i pro AI.
import type { Id } from '../../ids/index.ts';
import type { Model } from '../../model/types.ts';
import { putOpenings, putSlabOpenings } from '../../model/update.ts';
import { stationAt } from '../../opening/along.ts';
import type { Opening } from '../../opening/types.ts';
import type { SlabOpening } from '../../slab-opening/types.ts';
import { allTags, fillKind, formatTag, nextTag, roofTags } from '../../window/tags.ts';
import type { OpeningFill, WindowKind } from '../../window/types.ts';
import { OPENING_IDS, openingOf } from '../opening/shared.ts';
import { S } from '../schema.ts';
import { defineCommand, fail } from '../types.ts';

/** Označení je v projektu jedinečné – okna ve stěně i střešní sdílejí jednu řadu. */
function assertFree(model: Model, id: Id, tag: string): void {
  const all = [...allTags(model), ...roofTags(model)];
  if (all.some(([other, t]) => other !== id && t.toLowerCase() === tag.toLowerCase()))
    fail('invalid', `Označení ${tag} už má jiné okno / dveře`);
}

/** Střešní okno (otvor ve střeše s výplní), nebo null. */
const roofWindowOf = (model: Model, id: Id): SlabOpening | null => {
  const o = model.slabOpenings[id];
  return o?.roofPlace && o.fill ? o : null;
};

/** Model bez tohoto střešního okna: jeho dosavadní číslo je pro něj volné. */
const without = (m: Model, { id }: SlabOpening): Model => {
  const { [id]: _own, ...slabOpenings } = m.slabOpenings;
  return { ...m, slabOpenings };
};

export const openingSetTag = defineCommand<{ openingId: Id; tag: string | null }>({
  name: 'opening.setTag',
  label: 'Označení okna / dveří',
  description:
    'Přepíše označení okna, dveří nebo střešního okna v popisce (např. O05, D12). Stejné označení u jiného okna / dveří se ' +
    'odmítne. null = zpět automaticky (nejmenší volné číslo podle pořadí).',
  group: 'Okno',
  params: S.object({ openingId: S.id, tag: { oneOf: [{ type: 'string' }, { type: 'null' }] } }, [
    'openingId',
    'tag',
  ]),
  run(model, p) {
    const tag = p.tag?.trim() ?? null;
    if (tag === '') return fail('invalid', 'Označení nesmí být prázdné');
    if (tag) assertFree(model, p.openingId, tag);
    const roof = roofWindowOf(model, p.openingId);
    if (roof?.fill)
      return {
        model: putSlabOpenings(model, [
          { ...roof, fill: { ...roof.fill, tag: tag ?? nextTag(without(model, roof), 'window') } },
        ]),
      };
    const o = openingOf(model, p.openingId);
    if (!o.fill) return fail('invalid', 'Otvor nemá okno ani dveře');
    const { tag: _old, ...fill } = o.fill;
    return { model: putOpenings(model, [{ ...o, fill: tag ? { ...fill, tag } : fill }]) };
  },
});

type Tagged = Opening | SlabOpening;
const inRoof = (o: Tagged): o is SlabOpening => 'roofPlace' in o && !!o.roofPlace;

/** Pořadí pro přečíslování: podle přidání, nebo podle polohy (podlaží, zleva doprava, shora dolů). */
function ordered(model: Model, ops: Tagged[], order: 'added' | 'position'): Tagged[] {
  if (order === 'added') return ops;
  const at = (o: Tagged) => {
    const z = model.storeys[o.storeyId]?.elevation ?? 0;
    if (inRoof(o)) {
      const xs = o.outline.map((v) => v.x);
      const ys = o.outline.map((v) => v.y);
      return { z, x: Math.min(...xs, Infinity), y: -Math.max(...ys, -Infinity) };
    }
    const w = 'hostId' in o ? model.elements[o.hostId] : undefined;
    if (w?.category !== 'wall' || !('offset' in o)) return { z, x: 0, y: 0 };
    // Skutečný střed otvoru: stěna může být kreslená zprava doleva i svisle.
    const c = stationAt(w.path, o.offset + o.width / 2).point;
    return { z, x: Math.round(c.x), y: -Math.round(c.y) };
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
    'shora dolů, zleva doprava). Okna zahrnují i střešní. Ruční označení se přepíšou.',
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
    const walls = Object.values(model.openings).filter((o) => fillKind(model, o) === p.kind && o.fill);
    const roofs = Object.values(model.slabOpenings).filter(
      (o) => p.kind === 'window' && o.roofPlace && o.fill,
    );
    let n = p.start ?? 1;
    const tags = new Map(
      ordered(model, [...walls, ...roofs], p.order ?? 'added').map((o) => [o.id, formatTag(p.kind, n++)]),
    );
    const tagged = <T extends Tagged>(o: T): T => ({ ...o, fill: { ...o.fill, tag: tags.get(o.id) } });
    return { model: putSlabOpenings(putOpenings(model, walls.map(tagged)), roofs.map(tagged)) };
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
