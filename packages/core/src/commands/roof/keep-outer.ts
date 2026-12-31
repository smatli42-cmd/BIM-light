// Vnější tvar střechy při úpravě skladby (nález z praxe 2026-12-30): vrstvy se počítají od referenční roviny
// (spodní líc nosné vrstvy). Když se smazáním, přesunem nebo změnou funkce stane nosnou jiná vrstva, rovina se ve
// skladbě přesune a krytina by poskočila. Referenční čára střech se proto posune tak, aby krytina zůstala.
import { roofLayerOffsets } from '../../roof/queries.ts';
import type { Roof } from '../../roof/types.ts';
import { allRoofs } from '../../roof/queries.ts';
import type { Id } from '../../ids/index.ts';
import type { Model } from '../../model/types.ts';
import { putElements } from '../../model/update.ts';
import type { WallLayer } from '../../wall-type/types.ts';

type Layers = readonly WallLayer[];

/** Úprava vrstev skladby. */
export type LayerChange =
  { readonly kind: 'add' | 'remove' | 'update'; readonly index: number } | { readonly kind: 'move' };

const EPS = 1e-6;
const top = (l: Layers) => roofLayerOffsets(l).at(-1) ?? 0;
/** Leží vrstva `i` celá pod referenční rovinou? */
const isUnder = (l: Layers, i: number) => (roofLayerOffsets(l)[i] ?? 0) < -EPS;
const coreAt = (l: Layers) =>
  Math.max(
    0,
    l.findIndex((x) => x.function === 'core'),
  );

/** Kde má po úpravě ležet krytina (mm kolmo od dosavadní referenční roviny). */
function wantedTop(was: Layers, now: Layers, c: LayerChange): number {
  const thick = (l: Layers) => l.reduce((s, x) => s + x.thickness, 0);
  const grown = thick(now) - thick(was);
  // Vrstva nad nosnou mění tloušťku nahoru; nosná a vrstvy pod ní při smazání a přidání dolů.
  if (c.kind === 'move') return top(was);
  if (c.kind === 'update') return isUnder(was, c.index) ? top(was) : top(was) + grown;
  return c.index <= coreAt(was) ? top(was) : top(was) + grown;
}

const cosOf = (slope: number) => Math.cos((slope * Math.PI) / 180);
const slopes = (r: Roof) => r.edges.flatMap((e) => (e.kind === 'gable' ? [] : [e.slope]));

const mm = (v: number) => `${Math.round(Math.abs(v))} mm`;

/**
 * Střechy se skladbou `compositionId` po úpravě vrstev: ref. čára posunutá tak, aby vnější tvar zůstal. Zesílení nosné
 * vrstvy zvedá krytinu dál (Archicad i Revit: roste od referenční roviny), ale program to řekne.
 */
export function keepOuterShape(
  m: Model,
  compositionId: Id,
  was: Layers,
  change: LayerChange,
): { model: Model; notes?: string[] } {
  const now = m.compositions[compositionId]?.layers ?? was;
  const used = allRoofs(m).filter((r) => m.roofTypes[r.typeId]?.compositionId === compositionId);
  if (!used.length) return { model: m };
  const shift = wantedTop(was, now, change) - top(now);
  if (Math.abs(shift) > EPS) {
    // Rovina posunutá kolmo o `shift` je svisle o shift / cos; různé sklony jedna výška přesně nesrovná.
    const moved = used.map((r) => ({
      ...r,
      refOffset: r.refOffset + shift / cosOf(Math.max(0, ...slopes(r))),
    }));
    const mixed = used.some((r) => new Set(slopes(r)).size > 1);
    const note =
      `Nosnou vrstvou je teď jiná vrstva – referenční čára střech se posunula ${shift > 0 ? 'nahoru' : 'dolů'}, ` +
      `krytina zůstala na místě${mixed ? ' (u rovin s menším sklonem se o něco posunula)' : ''}.`;
    return { model: putElements(m, moved), notes: [note] };
  }
  const risen = top(now) - top(was);
  if (change.kind === 'update' && change.index === coreAt(was) && Math.abs(risen) > EPS) {
    const way = risen > 0 ? ['zvedla', 'sniž'] : ['klesla', 'zvyš'];
    const slope = Math.max(0, ...used.flatMap(slopes));
    return {
      model: m,
      notes: [
        `Krytina se ${way[0]} o ${mm(risen)} (kolmo ke střeše), nosná vrstva se měří od svého spodku. Má-li vnější ` +
          `tvar zůstat, ${way[1]} výšku referenční čáry o ${mm(risen / cosOf(slope))}.`,
      ],
    };
  }
  return { model: m };
}
