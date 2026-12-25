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
  const next: { exterior?: RevealWrap; interior?: RevealWrap } = { ...old };
  for (const side of ['exterior', 'interior'] as const) {
    const v = p[side];
    if (v === 'type') delete next[side];
    else if (v) next[side] = v;
  }
  return Object.keys(next).length ? next : undefined;
}

interface SetReveal {
  openingIds: Id[];
  exterior?: RevealWrap | 'type';
  interior?: RevealWrap | 'type';
  insulation?: number | null;
}

function patched(fill: OpeningFill, p: SetReveal): OpeningFill {
  const { revealWrap: old, insulationReveal: thick, ...rest } = fill;
  const revealWrap = merged(old, p);
  const insulationReveal = p.insulation === undefined ? thick : (p.insulation ?? undefined);
  return {
    ...rest,
    ...(revealWrap ? { revealWrap } : {}),
    ...(insulationReveal === undefined ? {} : { insulationReveal }),
  };
}

export const openingSetReveal = defineCommand<SetReveal>({
  name: 'opening.setReveal',
  label: 'Napojení vrstev v ostění',
  description:
    'Jen u těchto oken / dveří: napojení vrstev stěny do ostění vně (exterior) a uvnitř (interior) a tloušťka ' +
    'zateplení v ostění (insulation, mm), když je rám hlouběji než izolace; 0 = stejná jako přetažení přes rám ' +
    '(opening.setInsulationOverlap), null = podle typu. Které vrstvy se zalamují, říká typ stěny ' +
    '(wallType.updateLayer reveal). Výsledek ukáže opening.reveal.',
  group: 'Okno',
  params: S.object(
    {
      openingIds: OPENING_IDS,
      exterior: SIDE('vně'),
      interior: SIDE('uvnitř'),
      insulation: {
        oneOf: [{ type: 'number', minimum: 0 }, { type: 'null' }],
        description: 'tloušťka zateplení v ostění (mm)',
      },
    },
    ['openingIds'],
  ),
  run(model, p) {
    if (!p.exterior && !p.interior && p.insulation === undefined)
      return fail(
        'invalid',
        'Zadej napojení vně (exterior), uvnitř (interior) nebo tloušťku zateplení (insulation)',
      );
    const ops = p.openingIds.map((id) => {
      const o = openingOf(model, id);
      if (!o.fill) return fail('invalid', 'Otvor nemá okno ani dveře');
      return { ...o, fill: patched(o.fill, p) };
    });
    return { model: putOpenings(model, ops) };
  },
});
