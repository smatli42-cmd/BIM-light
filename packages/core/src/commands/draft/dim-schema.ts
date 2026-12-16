// Schéma kóty 2D (ED4) pro tvar v draft.create / draft.update (základ 15: AI zná tvar z popisu).
import { DRAFT_DIM_KINDS, type DraftItem, type DraftShape } from '../../drafting/types.ts';
import { dimTextError } from '../../drafting/dim-text.ts';
import type { Model } from '../../model/types.ts';
import { S, type JsonSchema } from '../schema.ts';
import { fail } from '../types.ts';

const REF: JsonSchema = {
  description:
    'vazba: úsek položky {draftId, edge}, úchyt {draftId, vertex}, nebo bod vložení bloku {base: true}',
  oneOf: [
    S.object({ draftId: S.id, edge: { type: 'integer', minimum: 0 } }, ['draftId', 'edge']),
    S.object({ draftId: S.id, vertex: { type: 'integer', minimum: 0 } }, ['draftId', 'vertex']),
    S.object({ base: { type: 'boolean', enum: [true] } }, ['base']),
  ],
};

export const DIM_SHAPE_SCHEMA: JsonSchema = S.object(
  {
    kind: S.enumOf(['dim'], 'kóta 2D (pohodlněji příkaz draft.dimension)'),
    dim: S.enumOf(DRAFT_DIM_KINDS, 'druh kóty'),
    points: {
      type: 'array',
      items: S.point,
      description:
        'aligned [a, b, at] · radius / diameter [střed, bod na kružnici, at] · angle [vrchol, bod 1. ramene, ' +
        'bod 2. ramene, at] · arcLength [střed, začátek, konec, at]; at = poloha kótovací čáry / textu',
    },
    refs: { type: 'array', items: REF },
    text: { oneOf: [{ type: 'string' }, { type: 'null' }], description: 'přepsaný text; null = hodnota' },
  },
  ['kind', 'dim', 'points'],
);

/** Vazby kóty 2D ukazují na existující kresbu téhož vlastníka, ne na kótu (kontrola rozdílu ED3/ED4). */
export function checkDimRefs(m: Model, owner: DraftItem['owner'], s: DraftShape): void {
  if (s.kind !== 'dim') return;
  const bad = dimTextError(s.text);
  if (bad) fail('invalid', bad);
  for (const r of s.refs ?? []) {
    if ('base' in r && owner.kind !== 'block') fail('invalid', 'Bod vložení má jen kresba bloku');
    if (!('draftId' in r)) continue;
    const t = m.drafts[r.draftId] ?? fail('not-found', `Kótovaná kresba ${r.draftId} neexistuje`);
    if (t.shape.kind === 'dim') fail('invalid', 'Kóta nemůže kótovat jinou kótu');
    if (JSON.stringify(t.owner) !== JSON.stringify(owner))
      fail('invalid', 'Kóta a kótovaná kresba musí patřit stejnému výkresu nebo pohledu');
  }
}
