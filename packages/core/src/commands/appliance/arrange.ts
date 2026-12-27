// Přestavba spodní skříňky pro spotřebič a zpět (navrh-linka-spotrebice 3 a 4): volá ji uložení do přihrádky
// (item.place, item.update › mount slot), zpátky vrací appliance.restoreCabinet.
import { arrangeFor, bayRefusal, hasInside } from '../../appliance/arrange.ts';
import { withoutGoneBoards } from '../../cabinet/board-gone.ts';
import { rebuildCabinet } from '../../cabinet/spaces.ts';
import { cabinetTemplate } from '../../cabinet/templates.ts';
import type { Cabinet, CorpusParams, SpaceNode } from '../../cabinet/types.ts';
import { markRef } from '../../furniture/note-marks.ts';
import type { Id } from '../../ids/index.ts';
import { slotOf } from '../../item/mount-types.ts';
import type { ItemType } from '../../item/types.ts';
import type { Model } from '../../model/types.ts';
import { withTemplateHandles } from '../cabinet/handle-type.ts';
import { cabinetOf, putCabinet } from '../cabinet/shared.ts';
import { S } from '../schema.ts';
import { defineCommand, fail } from '../types.ts';

/** Dílce korpusu, které nika pro troubu nechá i se zámkem, materiálem a číslem; odebrané zůstanou odebrané. */
const KEEP = new Set(['side-l', 'side-r', 'bottom', 'plinth']);
/** Totéž u místa pro myčku: korpus nemá, zbude sokl. */
const PLINTH = new Set(['plinth']);

/** Skříňka s novým vnitřkem: bez vlastních čel, posuvných dveří a ručních dílců; `back` = se zády. */
function renewed(c: Cabinet, corpus: CorpusParams, spaces: SpaceNode, back: boolean): Cabinet {
  const { fronts: _f, sliding: _s, ...rest } = c;
  const keep = corpus.bay || c.corpus?.bay ? PLINTH : KEEP;
  const removed = [...(c.removed ?? []).filter((k) => keep.has(k)), ...(back ? [] : ['back'])];
  const boards = c.boards.filter((b) => b.gen && keep.has(b.gen));
  return withoutGoneBoards(c, rebuildCabinet({ ...rest, boards, removed }, corpus, spaces));
}

/** Model se skříňkou připravenou na spotřebič a přihrádka pro něj; null = skříňka zůstane, jak je. */
export function arranged(
  m: Model,
  t: ItemType,
  h: { readonly cabinetId: Id; readonly path?: readonly number[] },
  notes: string[],
  except?: Id,
): { model: Model; path: readonly number[] } | null {
  const c = cabinetOf(m, h.cabinetId);
  const plan = arrangeFor(m, t, c.id, h.path, except);
  if (!plan) return null;
  const no = plan.kind === 'bay' && bayRefusal(m, t, c.id);
  if (no) fail('invalid', no.message);
  if (plan.kind === 'open') {
    const open = { ...c, removed: [...(c.removed ?? []), 'back'] };
    return { model: putCabinet(m, rebuildCabinet(open, plan.corpus, plan.spaces)), path: plan.path };
  }
  if (hasInside(c))
    notes.push(
      plan.kind === 'bay'
        ? `Skříňku ${markRef(c.id)} nahradilo místo pro myčku – zbylo jen čelo a sokl.`
        : `Vnitřek skříňky ${markRef(c.id)} nahradila nika pro spotřebič a zásuvka pod ní.`,
    );
  return { model: putCabinet(m, renewed(c, plan.corpus, plan.spaces, false)), path: plan.path };
}

export const applianceRestoreCabinet = defineCommand<{ cabinetId: Id }>({
  name: 'appliance.restoreCabinet',
  label: 'Vrátit skříňku',
  description:
    'Z prázdného místa pro myčku v lince (cabinet.get › corpus.bay) udělá zase běžnou kuchyňskou skříňku se zásuvkou ' +
    'a dvířky; šířka, výška, hloubka, sokl a místo v řadě zůstanou. Myčku v místě nejdřív smaž nebo přesuň.',
  group: 'Nábytek',
  examples: [{ cabinetId: 'CABINET_1' }],
  params: S.object({ cabinetId: S.id }, ['cabinetId']),
  run(model, { cabinetId }, ctx) {
    const c = cabinetOf(model, cabinetId);
    if (!c.corpus?.bay) fail('invalid', `${c.name} není místo pro myčku`);
    if (Object.values(model.items).some((it) => slotOf(it)?.cabinetId === c.id))
      fail('invalid', 'V místě stojí myčka – nejdřív ji smažte nebo přesuňte');
    const base = cabinetTemplate('kitchen-base') ?? fail('not-found', 'Šablona kitchen-base není');
    const own = withTemplateHandles(model, ctx, base.spaces);
    const { bay: _b, ...corpus } = c.corpus;
    return { model: putCabinet(own.model, renewed(c, corpus, own.spaces, true)) };
  },
});
