// Celistvost – anotace: kóty, značky, výškové kóty, popisy skladby a 2D kresba míří na existující prvky,
// podlaží, řezy a vrstvy anotací; výkres na své razítko a kóty razítka na jeho kresbu (V3).
import { hasDimPart } from '../cabinet/board-points.ts';
import { isOutlineRef, type DimRef } from '../dimension/types.ts';
import type { Id } from '../ids/index.ts';
import { labelTypesOf } from '../label/registry.ts';
import type { LevelRef } from '../level-dim/types.ts';
import type { SectionDimRef } from '../section-dim/types.ts';
import { isBuiltinBlock } from '../sheet/title-block.ts';
import { req } from './check-elements.ts';
import { checkHatch } from './check-types.ts';
import { each, who, type Owner, type Report } from './report.ts';

const OUTLINE_CATEGORY = { slab: 'slab', beam: 'beam' } as const;

function checkDimRef(r: Report, o: Owner, field: string, ref: DimRef): void {
  if (!isOutlineRef(ref)) {
    r.element(o, `${field}.wallId`, req(ref.wallId), 'wall');
    r.ref(o, `${field}.openingId`, 'openings', ref.openingId);
  } else if (ref.outline === 'slabOpening' || ref.outline === 'roofWindow')
    r.ref(o, `${field}.ownerId`, 'slabOpenings', req(ref.ownerId));
  else if (ref.outline === 'draft') r.ref(o, `${field}.ownerId`, 'drafts', req(ref.ownerId));
  else if (ref.outline === 'stair') r.ref(o, `${field}.ownerId`, 'stairs', req(ref.ownerId));
  else if (ref.outline === 'footing') r.ref(o, `${field}.ownerId`, 'footings', req(ref.ownerId));
  else if (ref.outline === 'ceiling') r.ref(o, `${field}.ownerId`, 'ceilings', req(ref.ownerId));
  else if (ref.outline === 'item') r.ref(o, `${field}.ownerId`, 'items', req(ref.ownerId));
  else if (ref.outline === 'cabinet') checkBoard(r, o, field, ref.ownerId, req(ref.boardId), 'ownerId');
  else r.element(o, `${field}.ownerId`, req(ref.ownerId), OUTLINE_CATEGORY[ref.outline]);
}

function checkLevelRef(r: Report, o: Owner, field: string, ref: LevelRef): void {
  if (ref.kind === 'storey') r.ref(o, `${field}.storeyId`, 'storeys', req(ref.storeyId));
  else if (ref.kind === 'edge') wholePiece(r, o, field, req(ref.elementId));
  else if (ref.kind === 'layer') r.element(o, `${field}.elementId`, req(ref.elementId));
  else if (ref.kind === 'opening') r.ref(o, `${field}.openingId`, 'openings', req(ref.openingId));
  else if (ref.kind === 'draft') r.ref(o, `${field}.draftId`, 'drafts', req(ref.draftId));
  else if (ref.kind === 'terrainMark')
    r.ref(o, `${field}.planLevelDimId`, 'planLevelDims', req(ref.planLevelDimId));
  else if (ref.kind === 'stair') r.ref(o, `${field}.stairId`, 'stairs', req(ref.stairId));
  else if (ref.kind === 'ceiling') r.ref(o, `${field}.ceilingId`, 'ceilings', req(ref.ceilingId));
  else if (ref.kind === 'ceilingDetail') r.ref(o, `${field}.sectionId`, 'sections', req(ref.sectionId));
  else if (ref.kind === 'board') checkBoard(r, o, field, ref.cabinetId, ref.boardId, 'cabinetId');
}

/** Odkaz na dílec skříně (STAV-interier 1): skříň existuje a dílec v ní. */
function checkBoard(
  r: Report,
  o: Owner,
  field: string,
  cabinetId: string,
  boardId: string,
  key: string,
): void {
  r.ref(o, `${field}.${key}`, 'cabinets', req(cabinetId));
  const c = r.model.cabinets?.[cabinetId];
  if (c && !hasDimPart(r.model, c, boardId))
    r.add('dangling-ref', o, `${field}.boardId`, `${who(o)}: dílec ${boardId} ve skříni ${cabinetId} není`);
}

function checkSectionRef(r: Report, o: Owner, field: string, ref: SectionDimRef): void {
  if (ref.kind !== 'side') return checkLevelRef(r, o, field, ref);
  if (ref.side === 'edge' || ref.side === 'back')
    r.ref(o, `${field}.elementId`, 'sections', req(ref.elementId));
  else if (ref.side === 'draft') r.ref(o, `${field}.elementId`, 'drafts', req(ref.elementId));
  else if (ref.boardId) checkBoard(r, o, field, ref.elementId, ref.boardId, 'elementId');
  else wholePiece(r, o, field, req(ref.elementId));
}

/** Prvek stavby, kaslík na trám, nebo celý kus nábytku (kóta k jeho okraji ve výkresu kusu). */
function wholePiece(r: Report, o: Owner, field: string, id: string): void {
  const { cabinets, items, worktops, beamBoxes } = r.model;
  if (beamBoxes?.[id]) return;
  if (!cabinets[id] && !items[id] && !worktops[id]) r.element(o, `${field}.elementId`, id);
}

function checkDimensions(r: Report): void {
  each(r, 'dimensions', (d, o) => {
    r.ref(o, 'storeyId', 'storeys', req(d.storeyId));
    r.display(o, 'annotationLayerId', 'layers', req(d.annotationLayerId));
    if (d.kind === 'linear') {
      d.refs.forEach((ref, i) => checkDimRef(r, o, `refs[${i}]`, ref));
      r.element(o, 'arc.wallId', d.arc?.wallId, 'wall');
    } else if (d.kind === 'length') checkDimRef(r, o, 'ref', d.ref);
    else d.wallIds.forEach((id, i) => r.element(o, `wallIds[${i}]`, req(id), 'wall'));
  });
  each(r, 'wallTags', (t, o) => {
    r.ref(o, 'storeyId', 'storeys', req(t.storeyId));
    r.display(o, 'annotationLayerId', 'layers', req(t.annotationLayerId));
    r.element(o, 'wallId', req(t.wallId), 'wall');
    checkLabelType(r, o, 'typeId', t.typeId);
  });
}

function checkSectionAnnotations(r: Report): void {
  each(r, 'sections', (sec, o) => {
    r.ref(o, 'ceilingDetail.viewId', 'views', sec.ceilingDetail?.viewId);
    r.ref(o, 'ceilingDetail.typeId', 'ceilingEdgeTypes', sec.ceilingDetail?.typeId);
    // Posun popisky okna, dveří nebo stěny (label.move) patří prvku, který ve výkrese popisku má.
    for (const [id, spots] of Object.entries(sec.labelOffsets ?? {}))
      if ('wall' in spots) r.element(o, `labelOffsets.${id}`, id, 'wall');
      else r.ref(o, `labelOffsets.${id}`, 'openings', id);
  });
  each(r, 'levelDims', (d, o) => {
    r.ref(o, 'sectionId', 'sections', req(d.sectionId));
    r.display(o, 'annotationLayerId', 'layers', req(d.annotationLayerId));
    checkLevelRef(r, o, 'ref', d.ref);
  });
  each(r, 'planLevelDims', (d, o) => {
    r.ref(o, 'storeyId', 'storeys', req(d.storeyId));
    r.display(o, 'annotationLayerId', 'layers', req(d.annotationLayerId));
    checkLevelRef(r, o, 'ref', d.ref);
  });
  each(r, 'sectionDims', (d, o) => {
    r.ref(o, 'sectionId', 'sections', req(d.sectionId));
    r.display(o, 'annotationLayerId', 'layers', req(d.annotationLayerId));
    checkSectionRef(r, o, 'a', d.a);
    checkSectionRef(r, o, 'b', d.b);
  });
  each(r, 'compositionTags', (t, o) => {
    r.ref(o, 'sectionId', 'sections', req(t.sectionId));
    r.display(o, 'annotationLayerId', 'layers', req(t.annotationLayerId));
    r.element(o, 'elementId', req(t.elementId));
  });
}

/** Vlastní typ popisky prvku; projekt bez úprav má vestavěné typy (label/registry.ts). */
function checkLabelType(r: Report, o: Owner, field: string, id: Id | undefined): void {
  if (id && !labelTypesOf(r.model.display)[id])
    r.add('dangling-ref', o, field, `${who(o)}: typ popisky ${id} v projektu není`);
}

export function checkAnnotations(r: Report): void {
  checkDimensions(r);
  checkSectionAnnotations(r);
  each(r, 'drafts', (d, o) => {
    const w = d.owner;
    if (w.kind === 'storey') r.ref(o, 'owner.storeyId', 'storeys', req(w.storeyId));
    else if (w.kind === 'section') r.ref(o, 'owner.sectionId', 'sections', req(w.sectionId));
    else if (w.kind === 'sheet') r.ref(o, 'owner.sheetId', 'sheets', req(w.sheetId));
    else if (w.kind === 'block') r.ref(o, 'owner.blockId', 'blocks', req(w.blockId));
    else r.ref(o, 'owner.titleBlockId', 'titleBlocks', req(w.titleBlockId));
    r.display(o, 'annotationLayerId', 'layers', req(d.annotationLayerId));
    if ('hatchId' in d.shape) checkHatch(r, o, 'shape.hatchId', d.shape.hatchId);
    checkLabelType(r, o, 'shape.link.typeId', d.shape.kind === 'label' ? d.shape.link?.typeId : undefined);
  });
  // Značky 2D (Z1): blok, vlastník a skupina anotací.
  each(r, 'symbols', (s, o) => {
    r.ref(o, 'blockId', 'blocks', req(s.blockId));
    const w = s.owner;
    if (w.kind === 'storey') r.ref(o, 'owner.storeyId', 'storeys', req(w.storeyId));
    else if (w.kind === 'section') r.ref(o, 'owner.sectionId', 'sections', req(w.sectionId));
    else r.ref(o, 'owner.sheetId', 'sheets', req(w.sheetId));
    r.display(o, 'annotationLayerId', 'layers', req(s.annotationLayerId));
  });
  each(r, 'sheets', (s, o) => {
    r.ref(o, 'folderId', 'sheetFolders', s.folderId);
    if (!isBuiltinBlock(s.titleBlockId)) r.ref(o, 'titleBlockId', 'titleBlocks', s.titleBlockId);
  });
  each(r, 'titleBlocks', (b, o) => {
    for (const d of Object.values(b.dims ?? {}))
      for (const [k, ref] of [['a', d.a] as const, ['b', d.b] as const])
        if (ref.kind === 'draft') r.ref(o, `dims.${d.id}.${k}.draftId`, 'drafts', req(ref.draftId));
  });
  each(r, 'blocks', (b, o) => {
    r.ref(o, 'category', 'symbolCategories', b.category);
    for (const d of Object.values(b.dims ?? {}))
      for (const [k, ref] of [['a', d.a] as const, ['b', d.b] as const])
        if (ref.kind === 'draft') r.ref(o, `dims.${d.id}.${k}.draftId`, 'drafts', req(ref.draftId));
  });
  // Kreslený profil se kreslí v bloku (ED5).
  each(r, 'profiles', (p, o) => {
    if (p.shape.kind === 'drawn') r.ref(o, 'shape.blockId', 'blocks', req(p.shape.blockId));
  });
}
