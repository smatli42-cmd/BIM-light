// Popiska okna a dveří na zkoušku (docs/maketa-editor-popisek.md, obrázky 8 a 9): typ na zvoleném kusu, posunutý
// od výchozího místa, bez zápisu do modelu. Kreslí ji stejná cesta jako výkres. Projekt bez oken nebo dveří má
// vzorový kus: malý projekt sestavený příkazy (jako náhled typu okna), aby kolem popisky byla skutečná stěna.
import { createCoreRegistry } from '../commands/all.ts';
import { Editor } from '../commands/editor.ts';
import type { Primitive } from '../drawing/primitives.ts';
import type { LabelSample, LabelSubject } from '../furniture/label-sample.ts';
import type { Vec2 } from '../geometry/index.ts';
import { sequentialIds, type Id } from '../ids/index.ts';
import { labelValues } from '../label/fields.ts';
import { spotTarget, type LabelType, type OpeningSpot } from '../label/types.ts';
import { createEmptyProject } from '../model/create.ts';
import type { Model } from '../model/types.ts';
import { openingFacts } from '../opening/draw.ts';
import { resolveGraphics } from '../style/graphics.ts';
import type { View } from '../view/types.ts';
import { openingLabel, openingPieceOf } from './opening-label.ts';
import { isOpeningLabel, openingLabelPrims } from './plan-tags.ts';

export interface OpeningLabelSubject extends LabelSubject {
  /** Projekt, ve kterém otvor je: otevřený, nebo vzorový. */
  readonly model: Model;
  readonly openingId: Id;
}

const SAMPLES = {
  window: { template: 'okno-2k', wall: 'Zdivo 300' },
  door: { template: 'dvere-1k', wall: 'Příčka 125' },
} as const;
type Kind = keyof typeof SAMPLES;

function build(kind: Kind): { model: Model; openingId: Id } {
  const newId = sequentialIds(8);
  const base = createEmptyProject(newId, 'Vzorový otvor');
  const ed = new Editor(base, { registry: createCoreRegistry(), newId });
  const run = (name: string, params: Record<string, unknown>): Id => {
    const r = ed.execute(name, params);
    if (!r.ok) throw new Error(`Vzorový otvor: ${r.error.message}`);
    return r.created[0] as Id;
  };
  const type = Object.values(base.wallTypes).find((t) => t.name === SAMPLES[kind].wall);
  const wallId = run('wall.create', {
    storeyId: Object.keys(base.storeys)[0],
    typeId: (type ?? Object.values(base.wallTypes)[0])?.id,
    path: { kind: 'line', start: { x: -3000, y: 0 }, end: { x: 3000, y: 0 } },
  });
  const openingId = run('window.place', {
    ...{ wallId, template: SAMPLES[kind].template, center: { x: 0, y: 0 } },
    // Vnější líc nahoře: popiska okna stojí nad stěnou, dveře se otvírají dolů.
    openSide: 'ref',
  });
  return { model: ed.model, openingId };
}

const built = new Map<Kind, { model: Model; openingId: Id }>();
function sampleOpening(kind: Kind) {
  const have = built.get(kind);
  if (have) return have;
  const next = build(kind);
  built.set(kind, next);
  return next;
}

/** Otvor `openingId` jako předloha náhledu; null nebo neznámý = vzorový kus druhu. */
export function openingLabelSubject(m: Model, kind: Kind, openingId: Id | null): OpeningLabelSubject {
  const own = openingId ? m.openings[openingId] : undefined;
  const values = own && labelValues(m, kind, own.id);
  const piece = own && openingPieceOf(m, own);
  if (own && values && piece) return { elementId: own.id, model: m, openingId: own.id, values, piece };
  const s = sampleOpening(kind);
  const o = s.model.openings[s.openingId];
  const sample = o && openingPieceOf(s.model, o);
  const row = labelValues(s.model, kind, s.openingId);
  if (!sample || !row) throw new Error('Vzorový otvor chybí');
  return { elementId: null, ...s, values: row, piece: sample };
}

/** Pohled na kus: u vzorového kusu jeho půdorys ve stylu a měřítku pohledu `view` projektu. */
export function openingLabelView(
  m: Model,
  s: { readonly model: Model },
  view: View,
): { model: Model; view: View } {
  if (s.model === m) return { model: m, view };
  const own = Object.values(s.model.views)[0] as View;
  const like = { ...own, styleId: view.styleId, scale: view.scale };
  const model = { ...s.model, display: m.display, views: { ...s.model.views, [own.id]: like } };
  return { model, view: like };
}

/** Popiska typu `type` u otvoru, `offset` od výchozího místa (mm výkresu). */
export function openingLabelSample(
  m: Model,
  view: View,
  o: { type: LabelType; spot: OpeningSpot; subject: OpeningLabelSubject; offset?: Vec2; scale: number },
): LabelSample {
  const { type, spot, subject, offset = { x: 0, y: 0 }, scale } = o;
  const at = openingLabelView(m, subject, view);
  const opening = at.model.openings[subject.openingId];
  const label = opening && openingLabel(at.model, opening, spot, scale, { type, offset });
  if (!opening || !label) throw new Error(`Popiska: otvor není druhu ${spotTarget(spot)}`);
  const g = resolveGraphics(m.display, at.view, openingFacts(at.model, opening)).effect;
  const thin = { pen: g.projectionPen, color: g.lineColor, lineType: g.lineType };
  return {
    lines: label.lines,
    layout: label.layout,
    primitives: openingLabelPrims({ id: opening.id, thin }, label, spot, scale),
    pen: g.projectionPen,
  };
}

/** Kresba bez popisek oken a dveří: všech, nebo jen otvoru `openingId`. */
export function withoutOpeningLabels(m: Model, prims: readonly Primitive[], openingId?: Id): Primitive[] {
  // Stejnou roli podkladu má i značka předmětu a popiska nábytku, ty zůstávají.
  const gone = (id: Id | undefined) => (openingId ? id === openingId : !!id && !!m.openings[id]);
  return prims.filter((p) => !isOpeningLabel(p) || !gone(p.source.elementId));
}
