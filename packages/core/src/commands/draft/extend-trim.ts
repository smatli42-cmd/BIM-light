// Prodloužit a Oříznout u 2D kresby (element.extend / element.trim s id položky kresby). Hranice v půdorysu:
// líce stěn a osy trámů podlaží a ostatní 2D kresba podlaží; v řezu ostatní 2D kresba řezu (Rozhodl Code 7).
// Oříznutí středu rozdělí čáru na dvě (druhá je nová položka se stejnými vlastnostmi).
import type { PathEnd, Vec2 } from '../../geometry/index.ts';
import { ownedBy } from '../../drafting/draw.ts';
import { shapeSegments } from '../../drafting/path.ts';
import {
  draftExtendHit,
  draftNearerEnd,
  draftTrim,
  withDraftEnd,
  type DraftTrim,
} from '../../drafting/trim.ts';
import type { DraftItem } from '../../drafting/types.ts';
import type { Id } from '../../ids/index.ts';
import type { Model } from '../../model/types.ts';
import { beamBoundaries, wallBoundaries } from '../../trim/boundaries.ts';
import type { Boundary, ExtendHit } from '../../trim/plan.ts';
import type { CommandContext, CommandResult } from '../types.ts';
import { fail } from '../types.ts';
import { putDraft } from './shared.ts';
import { pruneDraftDims } from './prune.ts';

/** Hranice pro položku kresby (bez ní samotné); `only` = jen tyto prvky. */
export function draftBoundaries(m: Model, d: DraftItem, only?: readonly Id[]): Boundary[] {
  const drafts = Object.values(m.drafts)
    // Kóta 2D není hranicí oříznutí (AutoCAD).
    .filter(
      (o) => o.id !== d.id && o.shape.kind !== 'dim' && ownedBy(o, d.owner) && (!only || only.includes(o.id)),
    )
    .map((o) => ({ elementId: o.id, curves: shapeSegments(o.shape) }));
  if (d.owner.kind !== 'storey') return drafts;
  const st = d.owner.storeyId;
  return [...wallBoundaries(m, st, d.id, only), ...beamBoundaries(m, st, d.id, only), ...drafts];
}

export interface DraftPick {
  readonly end?: PathEnd;
  readonly point?: Vec2;
}

export function draftExtendTarget(
  m: Model,
  d: DraftItem,
  pick: DraftPick,
  only?: readonly Id[],
): ExtendHit | null {
  const end = pick.end ?? (pick.point ? draftNearerEnd(d.shape, pick.point) : 'end');
  return draftExtendHit(d.shape, end, draftBoundaries(m, d, only));
}

export function extendDraft(m: Model, d: DraftItem, pick: DraftPick, only?: readonly Id[]): CommandResult {
  if (d.locked) fail('lock-violation', '2D kresba je zamčená');
  if (
    d.shape.kind === 'circle' ||
    d.shape.kind === 'hatch' ||
    d.shape.kind === 'text' ||
    d.shape.kind === 'label' ||
    d.shape.kind === 'dim' ||
    (d.shape.kind === 'polyline' && d.shape.path.closed)
  )
    fail('invalid', 'Prodloužit jde čára, oblouk nebo otevřená řetězová čára');
  const hit = draftExtendTarget(m, d, pick, only);
  if (!hit) fail('invalid', 'Prodloužení konce nic neprotne');
  return { model: putDraft(m, { ...d, shape: withDraftEnd(d.shape, hit.end, hit.point) }) };
}

export const draftTrimPlan = (m: Model, d: DraftItem, at: Vec2, only?: readonly Id[]): DraftTrim =>
  draftTrim(d.shape, at, draftBoundaries(m, d, only));

export function trimDraft(
  m: Model,
  d: DraftItem,
  at: Vec2,
  ctx: CommandContext,
  only?: readonly Id[],
): CommandResult {
  if (d.locked) fail('lock-violation', '2D kresba je zamčená');
  if (d.shape.kind === 'hatch') fail('invalid', 'Šrafa se neořezává – uprav její obrys úchyty');
  const plan = draftTrimPlan(m, d, at, only);
  if (plan.mode === 'none') fail('invalid', 'Čáru v tom místě nic neprotíná');
  const [first, second] = plan.pieces;
  if (!first)
    return {
      model: pruneDraftDims({
        ...m,
        drafts: Object.fromEntries(Object.entries(m.drafts).filter(([id]) => id !== d.id)),
      }),
    };
  let out = putDraft(m, { ...d, shape: first });
  if (!second) return { model: pruneDraftDims(out) };
  const id = ctx.newId();
  out = putDraft(out, { ...d, id, shape: second });
  return { model: pruneDraftDims(out), created: [id] };
}
