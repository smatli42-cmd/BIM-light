// Příkazy 2D kresby (základy 6, 22): vložit (čára, řetězová čára, oblouk, kružnice, šrafa), upravit vlastnosti
// a tvar, posunout úchyt, smazat. Přesun, kopie, otočení a zrcadlení jdou přes službu výběru
// (selection.move / copy / transform, klíč draftIds). Zamčenou položku jde jen odemknout (základ 28).
import { isListed } from '../../fixture/listed.ts';
import type { Vec2 } from '../../geometry/index.ts';
import type { DraftRole, DraftShape } from '../../drafting/types.ts';
import {
  DRAFT_DEFAULTS,
  LABEL_MARKERS,
  TEXT_ALIGNS,
  type LabelLink,
  type LabelMarker,
  type TextAlign,
} from '../../drafting/types.ts';
import { withVertex } from '../../drafting/transform.ts';
import { furnitureFactsOf } from '../../furniture/facts.ts';
import { linkedLabelText } from '../../furniture/label.ts';
import type { Id } from '../../ids/index.ts';
import type { Model } from '../../model/types.ts';
import { omitIds } from '../../model/update.ts';
import type { LineType } from '../../style/types.ts';
import { S } from '../schema.ts';
import { defineCommand, fail } from '../types.ts';
import { spreadPieceType } from '../label/piece-type.ts';
import { checkDimRefs } from './dim-schema.ts';
import { pruneDraftDims } from './prune.ts';
import { detachDims } from '../../drafting/dim2d-live.ts';
import { draftAlignBaseline } from './baseline.ts';
import { LEADER_COMMANDS } from './leaders.ts';
import { draftOffset } from './ops-offset.ts';
import { draftChamfer, draftFillet } from './ops-corner.ts';
import { DRAFT_OPS_SPLIT } from './ops-split.ts';
import { selectionStretch } from '../edit/stretch.ts';
import {
  draftLayer,
  draftOf,
  OWNER_FIELDS,
  ownerOf,
  type OwnerParams,
  PROP_FIELDS,
  putDraft,
  SHAPE_SCHEMA,
  LEADER_SCHEMA,
  LINK_SCHEMA,
  TEXT_LOOK,
  withTextDefaults,
} from './shared.ts';

interface Props {
  pen?: number | null;
  role?: DraftRole | null;
  lineType?: LineType | null;
  color?: string | null;
  annotationLayerId?: Id;
}

/** Existuje prvek, který popiska ukazuje? */
function linkedPiece(m: Model, link: LabelLink): boolean {
  const it = m.items[link.elementId];
  if (link.spot === 'fixture') return !!it && isListed(m, it);
  return !!furnitureFactsOf(m, link.elementId) || !!m.footings[link.elementId];
}

export const draftCreate = defineCommand<Props & OwnerParams & { shape: DraftShape }>({
  name: 'draft.create',
  label: '2D kresba',
  description:
    'Nakreslí položku 2D kresby (čáry nejsou BIM prvky): storeyId = do půdorysu podlaží (x, y v mm), nebo ' +
    'sectionId = do řezu (x = po výkrese, y = výška nad ±0,000), sheetId = na výkres (mm papíru), titleBlockId = ' +
    'do vlastního razítka (mm razítka; text s poli {Číslo výkresu}), blockId = do bloku Editoru 2D (mm bloku). shape = čára, řetězová čára (i uzavřená, ' +
    's oblouky – obdélník je uzavřená řetězová čára se 4 body), oblouk, kružnice, šrafa (obrys + ostrůvky, ' +
    'šrafa z knihovny, výplň). pen = tloušťka jako číslo pera řady ISO 128 (1 = 0,13 · 2 = 0,18 · 3 = 0,25 · ' +
    '4 = 0,35 · 5 = 0,5 · 6 = 0,7 · 7 = 1,0 mm; null = Dle hladiny; výchozí 1), color (barva čáry, null = Dle ' +
    'hladiny), lineType (null = Dle hladiny; hladina = skupina anotací, annotationLayer.list), ' +
    'role (v bloku: outline / inner / hidden / fill / aux = netiskne se / text / byBlock), annotationLayerId ' +
    '(výchozí skupina „Kresba 2D“).',
  group: 'Kresba 2D',
  params: S.object({ ...OWNER_FIELDS, shape: SHAPE_SCHEMA, ...PROP_FIELDS }, ['shape']),
  run(model, p, ctx) {
    const owner = ownerOf(p);
    const link = p.shape.kind === 'label' ? p.shape.link : undefined;
    if (link && !linkedPiece(model, link))
      fail('not-found', `link: skříň, předmět ani základ ${link.elementId} neexistuje`);
    checkDimRefs(model, owner, p.shape);
    const id = ctx.newId();
    const put = putDraft(model, {
      id,
      owner,
      shape: withTextDefaults(model, owner, p.shape),
      pen: p.pen === undefined ? DRAFT_DEFAULTS.pen : p.pen,
      lineType: p.lineType === undefined ? DRAFT_DEFAULTS.lineType : p.lineType,
      color: p.color ?? null,
      annotationLayerId: draftLayer(model, owner, p.annotationLayerId),
      locked: false,
      ...(p.role && { role: p.role }),
    });
    const m = spreadPieceType(put, put.drafts[id], link?.typeId);
    return { model: m, created: [id] };
  },
});

type HatchPatch = {
  /** Popiska nábytku (I1c): vazba na kus, null = zrušit. */
  link?: LabelLink | null;
  /** Text, výška a písmo textu / popisky (STAV-interier 2, 3; připomínka uživatele 2026-12-12). */
  text?: string;
  height?: number;
  font?: string | null;
  bold?: boolean;
  italic?: boolean;
  align?: TextAlign;
  textColor?: string | null;
  marker?: LabelMarker;
  /** Popiska nábytku: odkazová čára sama (true), nikdy (false), podle typu (null). */
  leader?: boolean | null;
  hatchId?: string | null;
  hatchPen?: number;
  fillColor?: string | null;
  outline?: boolean;
};

export const draftUpdate = defineCommand<
  Props & HatchPatch & { draftIds: Id[]; shape?: DraftShape; locked?: boolean }
>({
  name: 'draft.update',
  label: 'Upravit 2D kresbu',
  description:
    'Změní vlastnosti vybraných položek 2D kresby: pen (tloušťka jako číslo pera ISO 128), ' +
    'lineType, color (u všech tří null = Dle hladiny), role (null = bez role), annotationLayerId, locked; u šrafy ' +
    'hatchId (null = jen výplň), hatchPen, fillColor (null = bez výplně), outline; u textu a popisky text, ' +
    'height (mm na papíře), font (null = písmo stylu), bold, italic, align (jen text), textColor, ' +
    'marker a link (jen popiska; link = popiska nábytku, null = zrušit vazbu), leader (jen popisky nábytku, i víc najednou: false = bez ' +
    'odkazové čáry i mimo kus, true = čára se objeví sama, null = podle typu); písmo, barvu a pero popisky nábytku mění ' +
    'její typ (labelType.update). shape = nový tvar (jen u jedné položky). Zamčenou jde jen odemknout.',
  group: 'Kresba 2D',
  params: S.object(
    {
      draftIds: { type: 'array', items: S.id, minItems: 1 },
      shape: SHAPE_SCHEMA,
      ...PROP_FIELDS,
      hatchId: { oneOf: [{ type: 'string' }, { type: 'null' }] },
      hatchPen: { type: 'integer' },
      fillColor: { oneOf: [{ type: 'string' }, { type: 'null' }] },
      outline: { type: 'boolean' },
      text: { type: 'string', description: 'nový text (text, popiska)' },
      height: { type: 'number', minimum: 1, maximum: 20, description: 'výška písma (mm na papíře)' },
      ...TEXT_LOOK,
      align: S.enumOf(TEXT_ALIGNS, 'zarovnání textu'),
      textColor: { oneOf: [{ type: 'string' }, { type: 'null' }], description: 'barva textu popisky' },
      marker: S.enumOf(LABEL_MARKERS, 'zakončení popisky'),
      link: { oneOf: [LINK_SCHEMA, { type: 'null' }], description: 'popiska nábytku (null = text pevný)' },
      leader: LEADER_SCHEMA,
      locked: { type: 'boolean' },
    },
    ['draftIds'],
  ),
  run(model, p) {
    const { draftIds, shape, hatchId, hatchPen, fillColor, outline, ...rest } = p;
    const { text, height, font, bold, italic, align, textColor, marker, link, leader, ...props } = rest;
    const look = { text, height, font, bold, italic, align, textColor, marker, link, leader };
    const textPatch = Object.fromEntries(Object.entries(look).filter(([, v]) => v !== undefined));
    if (shape && draftIds.length !== 1) fail('invalid-params', 'Tvar jde měnit jen u jedné položky');
    if (onlyTypeLook(model, draftIds, p))
      fail('invalid', 'Písmo, barvu a pero popisky prvku určuje její typ (labelType.update, label.setType)');
    const hatch = { hatchId, hatchPen, fillColor, outline };
    const hatchPatch = Object.fromEntries(Object.entries(hatch).filter(([, v]) => v !== undefined));
    return {
      model: pruneDraftDims(
        draftIds.reduce((m, id) => {
          const d = draftOf(m, id);
          if (d.locked && !Object.keys(p).every((k) => k === 'locked' || k === 'draftIds'))
            fail('lock-violation', '2D kresba je zamčená');
          const base = shape ?? d.shape;
          const s =
            base.kind === 'hatch'
              ? { ...base, ...hatchPatch }
              : base.kind === 'text' || base.kind === 'label'
                ? textOnly(unlinkedText(m, base, textPatch), withSpot(base, textPatch))
                : base;
          const { role, ...own } = props;
          const { role: _old, ...kept } = d;
          const next = role === null ? kept : role ? { ...kept, role } : d;
          checkDimRefs(m, d.owner, s as DraftShape);
          const out = { ...next, ...own, shape: withTextDefaults(m, d.owner, s as DraftShape) };
          return spreadPieceType(putDraft(m, out), out, link?.typeId);
        }, model),
      ),
    };
  },
});

/** Vzhled popisky prvku drží její typ; tady by se změna uložila, ale neukázala. */
const TYPE_LOOK = ['height', 'font', 'bold', 'italic', 'textColor', 'marker', 'pen', 'lineType', 'color'];
const onlyTypeLook = (m: Model, ids: readonly Id[], p: object): boolean =>
  Object.keys(p).every((k) => k === 'draftIds' || TYPE_LOOK.includes(k)) &&
  ids.every((id) => {
    const s = m.drafts[id]?.shape;
    return s?.kind === 'label' && !!s.link;
  });

/** Zrušená vazba popisky prvku: zůstane text, který byl vidět; obyčejná popiska má jeden řádek. */
function unlinkedText(m: Model, s: DraftShape, patch: Record<string, unknown>): DraftShape {
  if (s.kind !== 'label' || !s.link || patch['link'] !== null) return s;
  const text = linkedLabelText(m, s.link) ?? s.text;
  return { ...s, text: text.split('\n').join(' – ') };
}

/** Vazba na stejný základ bez udaného místa zůstane na svém (popis, výšky, pásek). */
function withSpot(s: DraftShape, patch: Record<string, unknown>): Record<string, unknown> {
  const link = patch['link'] as LabelLink | null | undefined;
  const old = s.kind === 'label' ? s.link : undefined;
  if (!link || link.spot || !old?.spot || old.elementId !== link.elementId) return patch;
  const { spot, along } = old;
  return { ...patch, link: { spot, ...(along !== undefined && { along }), ...link } };
}

/** Vlastnosti textu na tvar: zarovnání jen u textu, barva textu a zakončení jen u popisky. */
function textOnly(s: DraftShape, patch: Record<string, unknown>): DraftShape {
  const { align, textColor, marker, link, leader, ...common } = patch;
  // Odkazová čára se volí jen u popisky nábytku; null = podle typu popisky, neukládá se.
  const tag = s.kind === 'label' && (link ?? s.link) ? { leader } : {};
  const own = s.kind === 'text' ? { align } : { textColor, marker, link, ...tag };
  const kept = Object.fromEntries(Object.entries(own).filter(([, v]) => v !== undefined));
  const out = { ...s, ...common, ...kept } as DraftShape & { link?: unknown; leader?: boolean | null };
  // link = null zruší vazbu popisky na nábytek (text zůstane poslední); přepsaný text vazbu zruší taky.
  if (out.link === null || (patch['text'] !== undefined && link === undefined)) {
    const { link: _gone, leader: _line, ...plain } = out;
    return plain as DraftShape;
  }
  if (out.leader !== null) return out as DraftShape;
  const { leader: _type, ...byType } = out;
  return byType as DraftShape;
}

export const draftSetVertex = defineCommand<{ draftId: Id; index: number; point: Vec2 }>({
  name: 'draft.setVertex',
  label: 'Posunout bod 2D kresby',
  description:
    'Posune úchyt položky 2D kresby do bodu (mm): index podle draft.list (vertices) – čára 0/1 = konce, ' +
    'řetězová čára = vrcholy, oblouk 0/1 = konce (změní úhel a poloměr), 2 = střed, kružnice 0 = střed, ' +
    '1 = bod na obvodu (poloměr), popiska 0 = hrot, 1 = zalomení, dál hroty dalších čar, šrafa = vrcholy obrysu a pak ostrůvků.',
  group: 'Kresba 2D',
  params: S.object({ draftId: S.id, index: { type: 'integer', minimum: 0 }, point: S.point }, [
    'draftId',
    'index',
    'point',
  ]),
  run(model, p) {
    const d = draftOf(model, p.draftId);
    if (d.locked) fail('lock-violation', '2D kresba je zamčená');
    return { model: putDraft(model, { ...d, shape: withVertex(d.shape, p.index, p.point) }) };
  },
});

export const draftDelete = defineCommand<{ draftIds: Id[] }>({
  name: 'draft.delete',
  label: 'Smazat 2D kresbu',
  description: 'Smaže položky 2D kresby (zamčené ne). Totéž dělá selection.delete s draftIds.',
  group: 'Kresba 2D',
  params: S.object({ draftIds: { type: 'array', items: S.id, minItems: 1 } }, ['draftIds']),
  run(model, p) {
    for (const id of p.draftIds)
      if (draftOf(model, id).locked) fail('lock-violation', '2D kresba je zamčená');
    const kept = detachDims(model, p.draftIds);
    return { model: pruneDraftDims({ ...kept, drafts: omitIds(kept.drafts, p.draftIds) }) };
  },
});

export const DRAFT_COMMANDS = [
  draftCreate,
  draftUpdate,
  draftSetVertex,
  draftDelete,
  draftAlignBaseline,
  ...LEADER_COMMANDS,
  // Úpravy 2D kresby (ED1, docs/STAV-editor-2d.md).
  draftOffset,
  draftFillet,
  draftChamfer,
  ...DRAFT_OPS_SPLIT,
  selectionStretch,
];
