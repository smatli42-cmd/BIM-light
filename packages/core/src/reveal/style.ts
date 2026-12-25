// Omítka a zateplení v ostění ve stylu pohledu (O1, položky `window.revealFinish` / `window.revealInsulation`
// a totéž pro dveře): skrytá položka vrstvu v kresbě ukončí na hraně otvoru, přepsané pero, barva nebo typ čáry
// platí pro čáry materiálu uvnitř stavebního otvoru. Bez úpravy se kresba nemění.
import { modelMemo } from '../memo/model-memo.ts';
import type { Stroke } from '../drawing/primitives.ts';
import type { Model } from '../model/types.ts';
import { openingFacts } from '../opening/draw.ts';
import type { Opening } from '../opening/types.ts';
import { resolveGraphics, type GraphicsResult } from '../style/graphics.ts';
import { drawItem, type ItemKey } from '../style/items/catalog.ts';
import { itemSpec, itemState } from '../style/items/resolve.ts';
import { itemContext, itemDetail } from '../style/items/view-items.ts';
import type { DrawItem } from '../style/items/types.ts';
import type { GraphicView } from '../view/types.ts';
import { fillPrefix } from '../window/fill-items.ts';
import { markHiddenReveal } from './hidden.ts';
import type { RevealKind } from './stack.ts';

const KINDS = ['finish', 'insulation'] as const satisfies readonly RevealKind[];

const keyOf = (model: Model, o: Opening, kind: RevealKind): ItemKey | null => {
  const t = o.fill && model.windowTypes[o.fill.typeId];
  if (!t) return null;
  return `${fillPrefix(t.kind)}.${kind === 'finish' ? 'revealFinish' : 'revealInsulation'}`;
};

/** Co styl, pohled nebo přepis prvku změnil proti čáře stěny (jen změněné vlastnosti). */
function changed(model: Model, view: GraphicView, g: GraphicsResult, key: ItemKey): Partial<Stroke> | null {
  const ctx = itemContext(model.display, view);
  const def = drawItem(key) as DrawItem;
  const base = itemState(itemSpec(def, itemDetail(ctx, def), [], ctx.meaning), g.effect, g.why);
  const now = g.itemState(key);
  const out = {
    ...(now.pen !== base.pen ? { pen: now.pen as Stroke['pen'] } : {}),
    ...(now.color !== base.color ? { color: now.color } : {}),
    ...(now.lineType !== base.lineType ? { lineType: now.lineType } : {}),
  };
  return Object.keys(out).length ? out : null;
}

export interface RevealLook {
  readonly opening: Opening;
  readonly hidden: ReadonlySet<RevealKind>;
  readonly stroke: Readonly<Partial<Record<RevealKind, Partial<Stroke>>>>;
}

/** Otvory, u kterých pohled ostění skrývá nebo přepisuje. */
export function revealLooks(model: Model, view: GraphicView): RevealLook[] {
  return Object.values(model.openings).flatMap((opening) => {
    if (!opening.fill || !model.windowTypes[opening.fill.typeId]) return [];
    const g = resolveGraphics(model.display, view, openingFacts(model, opening));
    // Skryté okno ostění nemění: vrstvy patří stěně.
    if (!g.effect.visible) return [];
    const hidden = new Set<RevealKind>();
    const stroke: Partial<Record<RevealKind, Partial<Stroke>>> = {};
    for (const kind of KINDS) {
      const key = keyOf(model, opening, kind);
      if (!key) continue;
      if (!g.itemState(key).visible) hidden.add(kind);
      else {
        const s = changed(model, view, g, key);
        if (s) stroke[kind] = s;
      }
    }
    return hidden.size || Object.keys(stroke).length ? [{ opening, hidden, stroke }] : [];
  });
}

const signature = (looks: readonly RevealLook[]) =>
  looks
    .filter((l) => l.hidden.size)
    .map((l) => `${l.opening.id}:${[...l.hidden].join('+')}`)
    .join('|');

const marked = modelMemo(
  (looks: readonly RevealLook[]) => signature(looks),
  (model, looks: readonly RevealLook[]): Model => {
    const own = looks.filter((l) => l.hidden.size && model.openings[l.opening.id]);
    const copies = own.map((l) => [l.opening.id, markHiddenReveal({ ...l.opening }, l.hidden)] as const);
    return { ...model, openings: { ...model.openings, ...Object.fromEntries(copies) } };
  },
);

/** Model pro kresbu pohledu: otvory se skrytým ostěním; nic skrytého = týž model. */
export function modelForReveals(model: Model, looks: readonly RevealLook[]): Model {
  return looks.some((l) => l.hidden.size) ? marked(model, looks) : model;
}
