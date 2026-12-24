// Kopie typu okna / dveří („Duplikovat“ a „Upravit jen kopii…“ v Editoru typů, docs/maketa-editor-typu.md
// pravidlo 6): kopie dostane další volnou značku a vybrané kusy na ni přejdou v jednom kroku Zpět.
import type { Id } from '../../ids/index.ts';
import type { Model } from '../../model/types.ts';
import { putOpenings, putSlabOpenings } from '../../model/update.ts';
import { nextMark, windowTypeInstanceIds } from '../../window/describe.ts';
import type { OpeningFill, WindowType } from '../../window/types.ts';
import { S } from '../schema.ts';
import { defineCommand, fail } from '../types.ts';
import { freeWindowTypeName, putType, typeOf } from './shared.ts';

/** Kusy typu `from` přejdou na typ `to` (rozměr kopie je stejný); cizí kus se odmítne. */
function reassigned(m: Model, ids: readonly Id[], from: WindowType, to: Id): Model {
  const own = new Set(windowTypeInstanceIds(m, from.id));
  const other = ids.find((id) => !own.has(id));
  if (other) fail('invalid-params', `${other} není kus typu ${from.mark}`);
  const moved = <T extends { readonly fill?: OpeningFill }>(all: Readonly<Record<Id, T>>): T[] =>
    ids.flatMap((id) => {
      const o = all[id];
      return o?.fill ? [{ ...o, fill: { ...o.fill, typeId: to } }] : [];
    });
  return putSlabOpenings(putOpenings(m, moved(m.openings)), moved(m.slabOpenings));
}

export const windowTypeDuplicate = defineCommand<{ typeId: Id; name?: string; openingIds?: Id[] }>({
  name: 'windowType.duplicate',
  label: 'Duplikovat typ okna / dveří',
  description:
    'Kopie typu s další volnou značkou (a názvem „… kopie“; obsazený název dostane číslo). openingIds = kusy tohoto typu (okna, dveře, ' +
    'střešní okna), které rovnou přejdou na kopii – ostatní zůstanou na původním typu („upravit jen kopii“). ' +
    'Vrací id nového typu.',
  group: 'Okno',
  params: S.object(
    {
      typeId: S.id,
      name: { type: 'string' },
      openingIds: { type: 'array', items: S.id, description: 'kusy typu, které přejdou na kopii' },
    },
    ['typeId'],
  ),
  run(model, p, ctx) {
    const src = typeOf(model, p.typeId);
    const t: WindowType = {
      ...src,
      id: ctx.newId(),
      mark: nextMark(model, src.kind),
      name: freeWindowTypeName(model, p.name ?? `${src.name} kopie`),
    };
    return { model: reassigned(putType(model, t), p.openingIds ?? [], src, t.id), created: [t.id] };
  },
});
