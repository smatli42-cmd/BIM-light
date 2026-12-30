// Předstěny podkroví jdou pryč s podhledem (smazání, jiné vedení). Co na nich mezitím udělal uživatel, se nesmaže potichu
// (základ 16): taková předstěna zůstane jako obyčejná a hláška řekne proč.
import type { Id } from '../../ids/index.ts';
import type { Model } from '../../model/types.ts';
import { omitIds, putElements } from '../../model/update.ts';
import { deleteElements } from '../../rules/delete.ts';
import { hostLine, type FrontWall } from '../../wall-front/place.ts';
import { isFrontType } from '../../wall-front/type.ts';
import { offFront } from '../wall-front/wall-front.ts';
import { atticFronts } from './attic-fronts.ts';

interface Off {
  readonly model: Model;
  readonly notes: readonly string[];
}

/** Proč předstěna zůstane; null = nic uživatelova na ní není. */
function keptFor(m: Model, w: FrontWall): string | null {
  if (Object.values(m.openings).some((o) => o.hostId === w.id)) return 'je v ní okno, dveře nebo výklenek';
  const notes = [m.dimensions, m.sectionDims, m.levelDims, m.planLevelDims, m.compositionTags];
  if (notes.some((r) => Object.values(r ?? {}).some((x) => JSON.stringify(x).includes(w.id))))
    return 'vede k ní kóta nebo popis';
  return !w.roofAttach || !isFrontType(m, w.typeId) || w.generator?.locked ? 'je upravená ručně' : null;
}

/** Předstěny pryč, předměty z nich zpátky na stěnu za nimi. `own` = maže je uživatel výslovně sám. */
export function withoutFronts(m: Model, ceilingId: Id, own: readonly Id[] = []): Off {
  const notes: string[] = [];
  const model = atticFronts(m, ceilingId).reduce((now, w) => {
    if (own.includes(w.id)) return now;
    const why = keptFor(now, w);
    if (why) {
      const { attic: _podhled, ...front } = w.front;
      notes.push(`Předstěna zůstala stát, ${why}. Smazat ji můžete zvlášť.`);
      return putElements(now, [{ ...w, front }]);
    }
    const line = hostLine(now, w.front, w.storeyId);
    const off = line ? offFront(now, w, line, { lo: Infinity, hi: -Infinity }, Infinity) : now;
    if (off !== now && (off.items !== now.items || off.electroElements !== now.electroElements))
      notes.push('Předměty z předstěny přešly na stěnu za ní.');
    return deleteElements(off, [w.id]);
  }, m);
  return { model, notes: [...new Set(notes)] };
}

/** Smaže podhledy i s předstěnami, které založily. */
export function withoutCeilings(m: Model, ids: readonly Id[], own: readonly Id[] = []): Off {
  const notes: string[] = [];
  const model = ids.reduce((now, id) => {
    const off = withoutFronts(now, id, own);
    notes.push(...off.notes);
    return off.model;
  }, m);
  return { model: { ...model, ceilings: omitIds(model.ceilings, ids) }, notes: [...new Set(notes)] };
}
