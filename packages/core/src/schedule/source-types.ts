// Zdroj „typy stěn“ (legenda skladeb, plán stěn Z8): jeden řádek = jeden typ; skladba jako text
// (od referenční strany), vlastnosti typu a počet a délka stěn typu podle filtru.
import type { Model } from '../model/types.ts';
import { bandAt, bandThickness, DEFAULT_CUT_HEIGHT } from '../wall/layers.ts';
import type { HeightBand, WallType } from '../wall-type/types.ts';
import { WALL_FUNCTION_LABELS } from '../wall-props/params.ts';
import { typeProperties } from '../wall-props/resolve.ts';
import { num, text, type ScheduleSourceDef } from './fields.ts';
import { bandName } from '../wall-type/bands.ts';
import { wallQuantities } from './quantities.ts';
import { filteredWalls } from './source-walls.ts';

const fmt = (v: number) => String(Math.round(v * 10) / 10).replace('.', ',');

const bandText = (m: Model, b: HeightBand) =>
  b.layers.map((l) => `${m.materials[l.materialId]?.name ?? '?'} ${fmt(l.thickness)}`).join(' + ');

/** Skladba typu; u více výškových pásů shora dolů, nižší s výškou („sokl 300: …“). */
const compositionText = (m: Model, t: WallType): string =>
  [...t.bands]
    .map((b, i) => ({ b, i }))
    .reverse()
    .map(
      ({ b, i }) =>
        (b.height === null ? '' : `${bandName(t, i).toLowerCase()} ${fmt(b.height)}: `) + bandText(m, b),
    )
    .join('; ');

export const TYPES_SOURCE: ScheduleSourceDef = {
  label: 'Typy stěn (legenda skladeb)',
  fields: [
    text('mark', 'Značka'),
    text('type', 'Typ'),
    num('thickness', 'Tloušťka', 'mm', 0, false),
    text('composition', 'Skladba'),
    text('function', 'Funkce'),
    text('loadBearing', 'Nosná'),
    text('isExternal', 'Vnější'),
    text('fireRating', 'Požární odolnost'),
    text('acousticRating', 'Neprůzvučnost'),
    num('length', 'Délka stěn', 'm', 2),
    num('count', 'Počet stěn', 'ks', 0),
  ],
  rows(m, def) {
    const walls = filteredWalls(m, def);
    return Object.values(m.wallTypes)
      .map((t) => {
        const own = walls.filter((w) => w.typeId === t.id);
        const band = bandAt(t, DEFAULT_CUT_HEIGHT);
        const p = typeProperties(t);
        return {
          mark: t.mark,
          type: t.name,
          thickness: bandThickness(band),
          composition: compositionText(m, t),
          function: WALL_FUNCTION_LABELS[p.function],
          loadBearing: p.loadBearing,
          isExternal: p.isExternal,
          fireRating: p.fireRating,
          acousticRating: p.acousticRating,
          length: own.reduce((s, w) => s + wallQuantities(m, w, 0).length, 0),
          count: own.length,
        };
      })
      .filter((r) => !def.filter.onlyUsed || r.count > 0);
  },
};
