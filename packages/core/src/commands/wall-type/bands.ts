// Příkazy výškových pásů a zakončení vrstev typu stěny (docs/editor-typu-skladby.md, akceptační list 1, 2, 5):
// každá úprava v editoru typů je jeden příkaz a jeden krok Zpět. Vrstvy pásu mění wallType.*Layer s bandIndex.
import { compositionUserCount } from '../../composition/user-count.ts';
import type { Id } from '../../ids/index.ts';
import type { Model } from '../../model/types.ts';
import { putElements } from '../../model/update.ts';
import { allWalls } from '../../wall/queries.ts';
import {
  addBand,
  bandName,
  bandWithOffset,
  DEFAULT_BAND_HEIGHT,
  mainBandIndex,
  recessedBand,
  removeBand,
  splitBand,
} from '../../wall-type/bands.ts';
import { LAYER_WRAPS, type HeightBand, type LayerWrap, type WallType } from '../../wall-type/types.ts';
import { wallTypeOf } from '../lookup.ts';
import { S } from '../schema.ts';
import { defineCommand, fail } from '../types.ts';
import { BAND_INDEX, bandOf, putValidType } from './shared.ts';

const GROUP = 'Typ stěny';
const HEIGHT = (text: string) => S.number(text, { exclusiveMinimum: 0 });

/**
 * Povrchy líců (surface-pattern/faces.ts: hlavní pás `ref`, nižší `ref:<pás>`) jdou při rozdělení a smazání pásu
 * se svým pásem; `to` = nové pořadí pásu, null = pás zmizel i s povrchem. `old` = typ před změnou.
 */
function moveFaces(m: Model, old: WallType, to: (band: number) => number | null): Model {
  const main = old.bands.length - 1;
  const last = mainBandIndex(wallTypeOf(m, old.id));
  const walls = allWalls(m).flatMap((w) => {
    if (w.typeId !== old.id || !w.surfaces) return [];
    const entries = Object.entries(w.surfaces).flatMap(([key, v]) => {
      const [side, at] = key.split(':');
      const band = to(at === undefined ? main : Number(at));
      return band === null ? [] : [[band === last ? side : `${side}:${band}`, v] as const];
    });
    const { surfaces: _s, ...rest } = w;
    return [entries.length ? { ...rest, surfaces: Object.fromEntries(entries) } : rest];
  });
  return walls.length ? putElements(m, walls) : m;
}

export const wallTypeAddBand = defineCommand<{ typeId: Id; height?: number }>({
  name: 'wallType.addBand',
  label: 'Přidat výškový pás',
  description:
    `Přidá typu stěny výškový pás (výchozí ${DEFAULT_BAND_HEIGHT} mm) těsně pod hlavní, nejvyšší pás; u typu s jedním ` +
    'pásem vznikne sokl. Pás dostane vlastní kopii vrstev hlavního pásu, vrstvy se pak mění zvlášť ' +
    '(wallType.updateLayer s bandIndex). Platí pro všechny stěny typu, referenční čára zůstane na místě.',
  group: GROUP,
  params: S.object({ typeId: S.id, height: HEIGHT('výška nového pásu (mm)') }, ['typeId']),
  run(model, p) {
    const t = wallTypeOf(model, p.typeId);
    return { model: putValidType(model, addBand(t, p.height ?? DEFAULT_BAND_HEIGHT)) };
  },
});

export const wallTypeSplitBand = defineCommand<{ typeId: Id; bandIndex: number; height?: number }>({
  name: 'wallType.splitBand',
  label: 'Rozdělit výškový pás',
  description:
    'Rozdělí pás typu stěny na dva se stejnými vrstvami. height = výška spodního dílu (mm), výchozí polovina; ' +
    `u hlavního (nejvyššího) pásu ${DEFAULT_BAND_HEIGHT} mm a zbytek zůstane hlavní.`,
  group: GROUP,
  params: S.object({ typeId: S.id, bandIndex: BAND_INDEX, height: HEIGHT('výška spodního dílu (mm)') }, [
    'typeId',
    'bandIndex',
  ]),
  run(model, p) {
    const t = wallTypeOf(model, p.typeId);
    const { height } = bandOf(t, p.bandIndex);
    const lower = p.height ?? (height === null ? DEFAULT_BAND_HEIGHT : Math.round(height / 2));
    if (height !== null && !(lower > 0 && lower < height))
      fail('invalid', `Díl musí být nižší než pás (${height} mm)`);
    const m = putValidType(model, splitBand(t, p.bandIndex, lower));
    return { model: moveFaces(m, t, (i) => (i >= p.bandIndex ? i + 1 : i)) };
  },
});

export const wallTypeRemoveBand = defineCommand<{ typeId: Id; bandIndex: number }>({
  name: 'wallType.removeBand',
  label: 'Smazat výškový pás',
  description:
    'Smaže výškový pás typu stěny; jeho výšku převezme pás nad ním. Po smazání hlavního (nejvyššího) pásu je ' +
    'hlavní ten pod ním. Poslední pás smazat nejde.',
  group: GROUP,
  params: S.object({ typeId: S.id, bandIndex: BAND_INDEX }, ['typeId', 'bandIndex']),
  run(model, p) {
    const t = wallTypeOf(model, p.typeId);
    bandOf(t, p.bandIndex);
    if (t.bands.length === 1) fail('invalid', 'Typ musí mít aspoň jeden výškový pás');
    const m = putValidType(model, removeBand(t, p.bandIndex));
    return { model: moveFaces(m, t, (i) => (i === p.bandIndex ? null : i > p.bandIndex ? i - 1 : i)) };
  },
});

/** Sdílí skladbu pásu jiný typ nebo jiný pás téhož typu? */
const isShared = (m: Model, t: WallType, i: number): boolean => {
  const id = t.bands[i]?.compositionId;
  return (
    !!id && (compositionUserCount(m, id) > 1 || t.bands.some((b, k) => k !== i && b.compositionId === id))
  );
};

/** Pás s ustoupením; sdílená skladba se nemění, pás dostane vlastní kopii. */
function withRecess(m: Model, t: WallType, i: number, band: HeightBand, recess: number): HeightBand {
  const main = t.bands[mainBandIndex(t)] as HeightBand;
  const next = recessedBand(main, band, recess);
  if (!next) return fail('invalid', `Ustoupení ${recess} mm je větší než izolace pásu`);
  if (next.layers === band.layers || !isShared(m, t, i)) return next;
  const { compositionId: _c, ...own } = next;
  return own;
}

export const wallTypeSetBand = defineCommand<{
  typeId: Id;
  bandIndex: number;
  height?: number;
  recess?: number;
  offset?: number;
}>({
  name: 'wallType.setBand',
  label: 'Upravit výškový pás',
  description:
    'Změní výškový pás typu stěny (jen zadané): height = výška (mm); recess = o kolik je vnější líc pásu za ' +
    'lícem hlavního pásu (mm, záporné = vystupuje) – změní tloušťku vnější izolace pásu, bez izolace posune celý ' +
    'pás; offset = posun celého pásu ven (+) nebo dovnitř (−). Hlavní (nejvyšší) pás vyplní zbytek výšky ' +
    'a ostatní se zarovnávají k němu, proto se takto nemění.',
  group: GROUP,
  params: S.object(
    {
      typeId: S.id,
      bandIndex: BAND_INDEX,
      height: HEIGHT('výška pásu (mm)'),
      recess: S.number('ustoupení líce za hlavní pás (mm)'),
      offset: S.number('posun pásu ven (mm)'),
    },
    ['typeId', 'bandIndex'],
  ),
  run(model, p) {
    const t = wallTypeOf(model, p.typeId);
    let band = bandOf(t, p.bandIndex);
    if (p.height === undefined && p.recess === undefined && p.offset === undefined)
      fail('invalid-params', 'Zadej výšku, ustoupení nebo posun pásu');
    if (p.recess !== undefined && p.offset !== undefined)
      fail('invalid-params', 'Zadej buď ustoupení (recess), nebo posun (offset)');
    if (p.bandIndex === mainBandIndex(t))
      fail('invalid', `${bandName(t, p.bandIndex)} vyplní zbytek výšky; uprav pás pod ním`);
    if (p.height !== undefined) band = { ...band, height: p.height };
    if (p.offset !== undefined) band = bandWithOffset(band, p.offset);
    if (p.recess !== undefined) band = withRecess(model, t, p.bandIndex, band, p.recess);
    const bands = t.bands.map((b, i) => (i === p.bandIndex ? band : b));
    return { model: putValidType(model, { ...t, bands }) };
  },
});

const WRAP = (where: string) =>
  S.enumOf(
    LAYER_WRAPS,
    `které povrchy zahnou ${where}: none žádné, exterior vnější, interior vnitřní, both obě`,
  );

export const wallTypeSetWrap = defineCommand<{ typeId: Id; openings?: LayerWrap; ends?: LayerWrap }>({
  name: 'wallType.setWrap',
  label: 'Zakončení vrstev',
  description:
    'Nastaví, které povrchové vrstvy typu stěny (funkce finish) zahnou do ostění otvorů (openings) a přes volný ' +
    'konec stěny (ends). Vnější povrch je poslední vrstva skladby. Výchozí je both. Tvar ostění a zateplení přes ' +
    'rám nastavuje typ okna.',
  group: GROUP,
  params: S.object({ typeId: S.id, openings: WRAP('do otvoru'), ends: WRAP('přes volný konec') }, ['typeId']),
  run(model, p) {
    const { wrapOpenings, wrapEnds, ...t } = wallTypeOf(model, p.typeId);
    if (p.openings === undefined && p.ends === undefined)
      fail('invalid-params', 'Zadej zakončení u otvorů (openings) nebo na volném konci (ends)');
    const [o, e] = [p.openings ?? wrapOpenings, p.ends ?? wrapEnds];
    // Výchozí „obě“ se neukládá, aby se typy daly porovnat.
    const next: WallType = {
      ...t,
      ...(o && o !== 'both' ? { wrapOpenings: o } : {}),
      ...(e && e !== 'both' ? { wrapEnds: e } : {}),
    };
    return { model: putValidType(model, next) };
  },
});

export const WALL_BAND_COMMANDS = [
  wallTypeAddBand,
  wallTypeSplitBand,
  wallTypeRemoveBand,
  wallTypeSetBand,
  wallTypeSetWrap,
] as const;
