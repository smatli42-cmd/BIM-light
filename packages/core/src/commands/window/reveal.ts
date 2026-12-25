// Napojení vrstev stěny na okno / dveře (etapa O1, rozhodnutí 14: ostění je stavba, ne nastavení zobrazení):
// přepis typu u jednotlivého otvoru. Co se zalomí a jak hluboko, počítá reveal/.
import type { Id } from '../../ids/index.ts';
import { putOpenings } from '../../model/update.ts';
import { REVEAL_WRAPS, type OpeningFill, type RevealWrap, type RevealWraps } from '../../window/types.ts';
import { OPENING_IDS, openingOf } from '../opening/shared.ts';
import { S, type JsonSchema } from '../schema.ts';
import { defineCommand, fail } from '../types.ts';

const WRAP_TEXT =
  'wall = podle stěny (povrchy a zateplení se zalomí), none = nezalamovat (konec na hraně otvoru)';

/** Napojení typu (windowType.update revealWrap). */
export const REVEAL_WRAP_SCHEMA: JsonSchema = {
  ...S.object(
    {
      exterior: S.enumOf(REVEAL_WRAPS, `vně: ${WRAP_TEXT}`),
      interior: S.enumOf(REVEAL_WRAPS, `uvnitř: ${WRAP_TEXT}`),
    },
    [],
  ),
  description: 'napojení vrstev stěny do ostění vně a uvnitř',
};

const SIDE = (side: string) =>
  S.enumOf([...REVEAL_WRAPS, 'type'], `${side}: ${WRAP_TEXT}, type = podle typu`);

/** Napojení s přepsanými stranami; `type` stranu vrátí typu, bez přepisu = undefined. */
function merged(
  old: RevealWraps | undefined,
  p: { exterior?: RevealWrap | 'type'; interior?: RevealWrap | 'type' },
) {
  const next = (['exterior', 'interior'] as const).flatMap((side) => {
    const v = p[side] ?? old?.[side];
    return v && v !== 'type' ? [[side, v] as const] : [];
  });
  return next.length ? (Object.fromEntries(next) as RevealWraps) : undefined;
}

interface SetReveal {
  openingIds: Id[];
  exterior?: RevealWrap | 'type';
  interior?: RevealWrap | 'type';
  insulation?: number | null;
  insulationTop?: number | null;
  overlapTop?: number | null;
}

/** Míry zateplení: parametr příkazu → pole výplně. */
const SIZES = {
  insulation: 'insulationReveal',
  insulationTop: 'insulationRevealTop',
  overlapTop: 'insulationOverlapTop',
} as const;
type Size = keyof typeof SIZES;
const SIZE_KEYS = Object.keys(SIZES) as Size[];

const SIZE = (description: string): JsonSchema => ({
  oneOf: [{ type: 'number', minimum: 0 }, { type: 'null' }],
  description,
});

function patched(fill: OpeningFill, p: SetReveal): OpeningFill {
  const { revealWrap: old, ...rest } = fill;
  const revealWrap = merged(old, p);
  return SIZE_KEYS.reduce<OpeningFill>(
    (now, key) => {
      const v = p[key];
      if (v === undefined) return now;
      const { [SIZES[key]]: _old, ...others } = now;
      return v === null ? others : { ...others, [SIZES[key]]: v };
    },
    { ...rest, ...(revealWrap ? { revealWrap } : {}) },
  );
}

export const openingSetReveal = defineCommand<SetReveal>({
  name: 'opening.setReveal',
  label: 'Napojení vrstev v ostění',
  description:
    'Jen u těchto oken / dveří: napojení vrstev stěny do ostění vně (exterior) a uvnitř (interior) a tloušťka ' +
    'zateplení v ostění (insulation, mm), když je rám hlouběji než izolace; 0 = stejná jako přetažení přes rám ' +
    '(opening.setInsulationOverlap). Nahoře (v nadpraží) zvlášť: insulationTop = tloušťka v ostění, overlapTop = ' +
    'přetažení přes rám, i 0. U měr null = podle typu; kulaté okno má jednu míru po obvodu. Které vrstvy se zalamují, říká typ stěny ' +
    '(wallType.updateLayer reveal). Výsledek ukáže opening.reveal.',
  group: 'Okno',
  params: S.object(
    {
      openingIds: OPENING_IDS,
      exterior: SIDE('vně'),
      interior: SIDE('uvnitř'),
      insulation: SIZE('tloušťka zateplení v ostění na stranách (mm)'),
      insulationTop: SIZE('tloušťka zateplení v ostění nahoře (mm)'),
      overlapTop: SIZE('přetažení zateplení přes rám nahoře (mm)'),
    },
    ['openingIds'],
  ),
  run(model, p) {
    if (!p.exterior && !p.interior && SIZE_KEYS.every((k) => p[k] === undefined))
      return fail(
        'invalid',
        'Zadej napojení vně (exterior), uvnitř (interior) nebo míru zateplení (insulation, insulationTop, overlapTop)',
      );
    const ops = p.openingIds.map((id) => {
      const o = openingOf(model, id);
      if (!o.fill) return fail('invalid', 'Otvor nemá okno ani dveře');
      return { ...o, fill: patched(o.fill, p) };
    });
    return { model: putOpenings(model, ops) };
  },
});
