// Záměr schodiště v příkazech (navrh-schodiste-2 část 2.6, etapa K1a): popis zón stopy a pravidel dělení
// pro AI, stopa z čáry (rychlé vytvoření – `stair.create`, `stair.update` s čárou, šířkou nebo lomy) a stopa
// zadaná po zónách. Stopa se ukládá a je pevná; kontrola normy nikdy nebrání příkazu (rozhodnutí C2).
import type { Model } from '../../model/types.ts';
import { keepPins, zonesAxis, zonesWidth } from '../../stair/footprint-edit.ts';
import { lineFootprint } from '../../stair/footprint-from-line.ts';
import {
  cloneZones,
  footprintError,
  STAIR_TOPS,
  type StairDivision,
  type StairWalkline,
  type StairZone,
} from '../../stair/footprint.ts';
import type { Stair } from '../../stair/types.ts';
import { S, type JsonSchema } from '../schema.ts';
import { fail } from '../types.ts';

const points = (min: number, description: string): JsonSchema => ({
  type: 'array',
  items: S.point,
  minItems: min,
  description,
});

const nullable = (s: JsonSchema, description: string): JsonSchema => ({
  oneOf: [s, { type: 'null' }],
  description,
});

/**
 * Nejvíc výšek v rameni: 100 × 170 mm = 17 m. Překlep („777“) by jinak kontrolu schodiště počítal minuty a program by
 * zamrzl (kontrola panelu 2026-12-29).
 */
const MAX_FLIGHT_RISERS = 100;
/** Nejvíc výšek celého schodiště (víc ramen). */
const MAX_RISERS = 200;

/** Špendlíky zón – tatáž pole čte info box (generovaný formulář, základ 15). */
export const STAIR_PIN_FIELDS: Record<'risers' | 'level', JsonSchema> = {
  risers: nullable(
    { type: 'integer', minimum: 1, maximum: MAX_FLIGHT_RISERS },
    'špendlík: počet výšek ramene (rameno s n výškami má n − 1 stupnic); null = dopočítat',
  ),
  level: nullable(
    { type: 'number', exclusiveMinimum: 0 },
    'špendlík: výška podesty nad nástupem (mm); null = dopočítat',
  ),
};

export const ZONES_SCHEMA: JsonSchema = {
  type: 'array',
  minItems: 1,
  description:
    'stopa = zóny od nástupu k výstupu: rameno { kind: "flight", left, right } = levý a pravý okraj ve směru ' +
    'výstupu od první k poslední podstupnici (přímé rameno = dva body na každém okraji, rovnoběžně; rameno po oblouku navíc arc { center, sweep }), podesta ' +
    '{ kind: "landing", outline } = mnohoúhelník, nebo "auto" = plocha mezi sousedními rameny (do L, rovně; ' +
    'ramena proti sobě potřebují obrys)',
  items: {
    oneOf: [
      S.object(
        {
          kind: S.enumOf(['flight'], 'zóna stupňů (rameno)'),
          left: points(2, 'levý okraj ve směru výstupu'),
          right: points(2, 'pravý okraj ve směru výstupu'),
          risers: STAIR_PIN_FIELDS.risers,
          arc: nullable(
            S.object(
              {
                center: { ...S.point, description: 'střed oblouků okrajů' },
                sweep: S.number('středový úhel (°): kladný = doleva (proti směru hodin), záporný = doprava', {
                  minimum: -720,
                  maximum: 720,
                }),
              },
              ['center', 'sweep'],
            ),
            'rameno po oblouku (točité, vřetenové): okraje jsou soustředné oblouky; left / right = [začátek, ' +
              'konec], konec se dopočítá ze začátku a úhlu; první hrana leží na paprsku ze středu',
          ),
        },
        ['kind', 'left', 'right'],
      ),
      S.object(
        {
          kind: S.enumOf(['landing'], 'zóna podesty'),
          outline: { oneOf: [points(3, 'obrys podesty'), S.enumOf(['auto'], 'plocha mezi rameny')] },
          level: STAIR_PIN_FIELDS.level,
        },
        ['kind', 'outline'],
      ),
    ],
  },
};

export interface DivisionFields {
  risers?: number | 'auto';
  going?: number | 'fit';
  top?: 'below' | 'flush';
  walkline?: StairWalkline;
}

export const DIVISION_FIELDS: Record<keyof DivisionFields, JsonSchema> = {
  risers: {
    oneOf: [
      { type: 'integer', minimum: 1, maximum: MAX_RISERS },
      S.enumOf(['auto'], 'nejmenší počet s h ≤ max. výška stupně typu'),
    ],
    description: 'počet výšek celkem (h = H / n přesně); "auto" = podle typu',
  },
  going: {
    oneOf: [{ type: 'number', exclusiveMinimum: 0 }, S.enumOf(['fit'], 'stupně vyplní zónu přesně')],
    description:
      'šířka stupně b (mm): "fit" = délka zóny / počet stupnic (výchozí); číslo = pevné b od začátku zóny ' +
      '(zbytek zóny je podesta, přesah ohlásí kontrola)',
  },
  top: S.enumOf(
    STAIR_TOPS,
    'napojení nahoře: below = poslední výška končí na hraně stropu, nejvyšší nášlap je podlaha (výchozí); ' +
      'flush = výstupní stupeň v úrovni podlahy je součást schodiště',
  ),
  walkline: {
    oneOf: [
      S.enumOf(['norm'], 'podle ČSN 73 4130 (v ose přímého ramene)'),
      S.object(
        {
          from: S.enumOf(['left', 'right', 'axis'], 'od levého / pravého okraje / od osy (kladně doleva)'),
          offset: S.number('odsazení (mm)'),
        },
        ['from', 'offset'],
      ),
    ],
    description:
      'poloha výstupní čáry (měří se na ní b); platí pro přímá ramena – zabíhavé rameno má zatím vždy čáru podle normy',
  },
};

export const divisionFrom = (p: DivisionFields, prev: StairDivision): StairDivision => ({
  risers: p.risers ?? prev.risers,
  going: p.going ?? prev.going,
  top: p.top ?? prev.top,
  walkline: p.walkline ?? prev.walkline,
});

/** Schodiště se stopou vytvořenou znovu z čáry; špendlíky zón zůstanou, když se sled zón nezměnil. */
export function withLineFootprint(m: Model, s: Stair): Stair {
  const zones = lineFootprint(m, s);
  if (typeof zones === 'string') fail('invalid', zones);
  return { ...s, footprint: keepPins(zones, s.footprint), footprintFrom: 'line' };
}

/** Schodiště se stopou zadanou po zónách; čára je pak jen její osa (přesun, úchopy sloupků, skupiny). */
export function withZones(s: Stair, given: readonly StairZone[]): Stair {
  const zones = cloneZones(given);
  const bad = footprintError(zones);
  if (bad) fail('invalid', bad);
  const pts = zonesAxis(zones);
  return {
    ...s,
    footprint: zones,
    footprintFrom: 'zones',
    points: pts,
    lineAt: 'center',
    width: Math.round(zonesWidth(zones) * 10) / 10,
    corners: pts.slice(2).map(() => 'landing'),
  };
}
