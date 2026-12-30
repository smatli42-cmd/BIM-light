// Výběr jen z 2D kresby (ED1, Rozhodl Code 1 v STAV-editor-2d): otočení, zrcadlení, měřítko, polární pole
// a mřížka v souřadnicích vlastníka kresby (půdorys, řez, výkres, razítko) – stejně na každé ploše. Smíšený
// výběr jde dál společnou službou K1 (shape-registry.ts) v půdorysu.
import { bakeDim, relinkCopies } from '../../drafting/dim2d-live.ts';
import { mapShape } from '../../drafting/transform.ts';
import type { DraftItem, DraftShape } from '../../drafting/types.ts';
import type { Vec2 } from '../../geometry/index.ts';
import { apply, type Similarity } from '../../group/placement.ts';
import type { Id } from '../../ids/index.ts';
import type { Model } from '../../model/types.ts';
import { SELECTION_KEYS, type SelectionIds } from '../../transform/types.ts';
import { draftOf, putDraft } from '../draft/shared.ts';
import { fail, type CommandContext } from '../types.ts';

export type ShapeMap = (s: DraftShape) => DraftShape;

/** Id kresby, když výběr obsahuje jen 2D kresbu; jinak null. */
export function draftOnly(sel: SelectionIds): readonly Id[] | null {
  const others = SELECTION_KEYS.some((k) => k !== 'draftIds' && (sel[k]?.length ?? 0) > 0);
  return !others && sel.draftIds?.length ? sel.draftIds : null;
}

export const bySimilarity =
  (t: Similarity): ShapeMap =>
  (s) =>
    mapShape(s, (p: Vec2) => apply(t, p), t.mirrored);

const unlocked = (d: DraftItem) => (d.locked ? fail('lock-violation', '2D kresba je zamčená') : d);

/** Na místě (jedna funkce) nebo kopie pro každou funkci; vrací model a id kopií. */
export function mapDrafts(
  model: Model,
  ids: readonly Id[],
  maps: readonly ShapeMap[],
  copy: boolean,
  ctx: CommandContext,
): { model: Model; created: Id[] } {
  let m = model;
  const created: Id[] = [];
  if (!copy) {
    const f = maps[0] as ShapeMap;
    for (const id of ids) {
      // Navázaná kóta otáčí body, které ukazuje (uložené mohou být starší).
      const d = bakeDim(model, unlocked(draftOf(m, id)));
      m = putDraft(m, { ...d, shape: f(d.shape) });
    }
    return { model: m, created };
  }
  for (const f of maps) {
    const batch = ids.map((id) => {
      const d = bakeDim(model, draftOf(model, id));
      return { ...d, id: ctx.newId(), locked: false, shape: f(d.shape) };
    });
    for (const c of relinkCopies(batch, new Map(ids.map((id, k) => [id, batch[k]?.id ?? id])))) {
      m = putDraft(m, c);
      created.push(c.id);
    }
  }
  return { model: m, created };
}

/** Střed výběru kresby (průměr úchytů) – polární pole bez otáčení kopií. */
export function draftsCenter(m: Model, ids: readonly Id[], vertices: (s: DraftShape) => Vec2[]): Vec2 {
  const pts = ids.flatMap((id) => vertices(draftOf(m, id).shape));
  const n = Math.max(pts.length, 1);
  return { x: pts.reduce((s, p) => s + p.x, 0) / n, y: pts.reduce((s, p) => s + p.y, 0) / n };
}
