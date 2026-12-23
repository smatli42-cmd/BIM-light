// Rozložit značku (návrh Značky 2D, kap. 6; AutoCAD EXPLODE): z kusu se stane obyčejná 2D kresba vlastníka
// ve stejné poloze a velikosti, kus zmizí. Ostatní výskyty bloku zůstanou.
import { bakeDim } from '../../drafting/dim2d-live.ts';
import { viewScale } from '../../drafting/text.ts';
import type { DraftItem } from '../../drafting/types.ts';
import type { Id } from '../../ids/index.ts';
import type { Model } from '../../model/types.ts';
import { omitIds } from '../../model/update.ts';
import { paperDrafts } from '../../sheet/paper-drafts.ts';
import { symbolFactor, symbolMirrored, symbolPointMap, symbolShape } from '../../symbol/geometry.ts';
import type { SymbolInstance } from '../../symbol/types.ts';
import { detachedShape } from '../block/shared.ts';
import { S, type JsonSchema } from '../schema.ts';
import { defineCommand, fail } from '../types.ts';
import { symbolBlock, symbolOf } from './shared.ts';

/** Měřítko, ve kterém se výkresová značka rozloží: zadaný pohled, jinak první půdorys podlaží / řez sám. */
function explodeScale(m: Model, s: SymbolInstance, viewId?: Id): number {
  if (viewId) return viewScale(m.views[viewId] ?? fail('not-found', `Pohled ${viewId} neexistuje`));
  if (s.owner.kind === 'section') return viewScale(m.sections[s.owner.sectionId] ?? {});
  if (s.owner.kind === 'storey') {
    const sid = s.owner.storeyId;
    return viewScale(Object.values(m.views).find((v) => v.storeyId === sid) ?? {});
  }
  return 1;
}

function exploded(m: Model, s: SymbolInstance, scale: number, newId: () => string): DraftItem[] {
  const b = symbolBlock(m, s.blockId);
  const k = symbolFactor(b, s, scale);
  const f = symbolPointMap(b, s, k);
  return paperDrafts(m, 'block', b.id).map((src) => {
    const d = bakeDim(m, src);
    return {
      ...d,
      id: newId(),
      owner: s.owner,
      annotationLayerId: s.annotationLayerId,
      shape: symbolShape(detachedShape(d.shape), f, k, symbolMirrored(s)),
      locked: false,
    };
  });
}

export const symbolExplode = defineCommand<{ ids: Id[]; viewId?: Id }>({
  name: 'symbol.explode',
  label: 'Rozložit značku',
  description:
    'Rozloží vložené značky na obyčejnou 2D kresbu jejich vlastníka (stejná poloha a velikost); kusy zmizí, ' +
    'blok i jeho další výskyty zůstanou. viewId = měřítko pro výkresovou značku v půdorysu (výchozí první ' +
    'půdorys podlaží). Vrátí id nové kresby.',
  group: 'Anotace',
  params: S.object({ ids: { type: 'array', items: S.id } as JsonSchema, viewId: S.id }, ['ids']),
  run(model, p, ctx) {
    if (!p.ids.length) fail('invalid', 'Nic není vybráno');
    const list = [...new Set(p.ids)].map((id) => symbolOf(model, id));
    if (list.some((s) => s.locked)) fail('lock-violation', 'Značka je zamčená');
    const drafts = list.flatMap((s) => exploded(model, s, explodeScale(model, s, p.viewId), ctx.newId));
    return {
      model: {
        ...model,
        symbols: omitIds(model.symbols, p.ids),
        drafts: { ...model.drafts, ...Object.fromEntries(drafts.map((d) => [d.id, d])) },
      },
      created: drafts.map((d) => d.id),
    };
  },
});
