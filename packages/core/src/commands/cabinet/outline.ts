// Dílec z obrysu (atyp A3b, navrh-atyp-nabytek-2 kap. 5 A3 bod 2, STAV-nabytek-atyp A3b Rozhodl Code 1–3):
// obrys desky zadaný body (AI) nebo nakreslený v okně Editoru 2D (Upravit obrys → Hotovo). Dílec dostane
// obalový rozměr, roh se posune o začátek obalu, profily hran zůstanou na hranách na stejné přímce.
// Vygenerovaný dílec se zamkne (přestavba ho nepřepíše). Jeden krok Zpět.
import { withCorners } from '../../cabinet/edge-corners.ts';
import { withShiftedCutouts } from '../../cabinet/board-cutouts.ts';
import { boardOutlineEdges, contourEdges, remapEdgeProfiles, sameArc } from '../../cabinet/board-edges.ts';
import { outlineBlockCheck, outlineBlockUses } from '../../cabinet/board-outline-block.ts';
import { boardOutline, isRectContour, rectContour, storedOutline } from '../../cabinet/board-outline.ts';
import type { Board, Cabinet } from '../../cabinet/types.ts';
import type { Block2D } from '../../block/types.ts';
import type { Model } from '../../model/types.ts';
import { contourBox, ringInside, ringPolygon, selfCrossAt } from '../../profile/contour.ts';
import type { Contour } from '../../profile/types.ts';
import { blockOf2D, freeBlockName, putBlock2D } from '../block/shared.ts';
import { CONTOUR, contourIn, drawContour, type ContourIn } from '../profile/shared.ts';
import { S } from '../schema.ts';
import { defineCommand, fail, type CommandContext } from '../types.ts';
import { remapFollows } from './follow-remap.ts';
import { keepItemsInPlan } from './keep-items.ts';
import { cabinetOf, GROUP, putCabinet } from './shared.ts';
import { isFreeTableTop, reshapeTableTop } from './table-edge.ts';

export const boardIn = (c: Cabinet, id: string): Board =>
  c.boards.find((b) => b.id === id) ?? fail('not-found', `Dílec ${id} ve skříni ${c.mark || c.id} není`);

/** Skříň s nahrazeným dílcem; vygenerovaný dílec se zamkne. */
export const withBoard = (c: Cabinet, b: Board): Cabinet => ({
  ...c,
  boards: c.boards.map((x) => (x.id === b.id ? { ...b, ...(b.gen && { locked: true }) } : x)),
});

/** Skříň s dílcem s novým obrysem; vazby ohýbaných desek a lamel na jeho hrany se přemapují (A3d-1). */
export function withOutline(model: Model, c: Cabinet, b: Board): { model: Model; notes?: string[] } {
  const was = boardIn(c, b.id);
  const free = { ...c, boards: c.boards.map((x) => (x.id === b.id ? b : x)) };
  const isTop = isFreeTableTop(c, was);
  const r = remapFollows(c, isTop ? free : withBoard(c, b), b.id);
  const table = isTop ? reshapeTableTop(model, r.cabinet, was, b) : null;
  if (table) return { model: table, ...(r.notes.length && { notes: r.notes }) };
  const next = putCabinet(model, r.cabinet);
  const m = b.orientation === 'flat' ? keepItemsInPlan(model, next, c.id) : next;
  return { model: m, ...(r.notes.length && { notes: r.notes }) };
}

/** Kontrola zadaného obrysu: aspoň 3 body, bez křížení, otvory uvnitř, aspoň 10 mm. */
export function checkContour(c: Contour): void {
  const pts = ringPolygon(c);
  if (pts.length < 3) fail('invalid', 'Obrys dílce potřebuje aspoň tři body');
  const x = selfCrossAt(pts);
  if (x) fail('invalid', `Obrys dílce kříží sám sebe v [${Math.round(x.x)}; ${Math.round(x.y)}]`);
  const k = contourBox(c);
  if (k.x1 - k.x0 < 10 || k.y1 - k.y0 < 10) fail('invalid', 'Obrys dílce musí mít aspoň 10 × 10 mm');
  for (const h of c.holes ?? [])
    if (!ringInside(h, { points: c.points, bulges: c.bulges }))
      fail('invalid', 'Otvor obrysu musí ležet celý uvnitř dílce');
}

/** Posun rohu dílce o začátek obalu (u, v) v rovině dílce. */
function shifted(b: Board, du: number, dv: number): Pick<Board, 'x' | 'y' | 'z'> {
  if (b.orientation === 'front') return { x: b.x + du, y: b.y, z: b.z + dv };
  if (b.orientation === 'side') return { x: b.x, y: b.y + du, z: b.z + dv };
  return { x: b.x + du, y: b.y + dv, z: b.z };
}

/** Dílec s novým obrysem (null / obdélník = bez obrysu). */
export function boardWithOutline(b: Board, raw: Contour | null): Board {
  if (raw) checkContour(raw);
  const { contour, box } = raw ? storedOutline(raw) : { contour: null, box: null };
  const rect = !contour || isRectContour(contour);
  const [du, dv] = box ? [box.x0, box.y0] : [0, 0];
  const size = box ? { length: box.x1 - box.x0, width: box.y1 - box.y0 } : {};
  const after = contourEdges(contour ?? rectContour(b.length, b.width), b.orientation).map((e) => ({
    ...e,
    a: { x: e.a.x + du, y: e.a.y + dv },
    b: { x: e.b.x + du, y: e.b.y + dv },
  }));
  const was = boardOutlineEdges(b);
  const kept = remapEdgeProfiles(was, after, b.edgeProfiles);
  // Nově zaoblený roh mezi hranami se stejným profilem profil dostane taky.
  const edgeProfiles = kept && withCorners(after, kept, (arc) => !was.some((x) => sameArc(x, arc)));
  const { outline: _o, edgeProfiles: _e, ...rest } = b;
  return {
    ...rest,
    ...withShiftedCutouts(b, du, dv),
    ...shifted(b, du, dv),
    ...size,
    ...(!rect && contour && { outline: contour }),
    ...(edgeProfiles && { edgeProfiles }),
  };
}

export const TRIANGLE_CORNERS = ['bottom-left', 'bottom-right', 'top-left', 'top-right'] as const;
export type TriangleCorner = (typeof TRIANGLE_CORNERS)[number];

/**
 * Pravoúhlý trojúhelník v obdélníku dílce (fronta-nalezu-2 PK-8: konzola, trojúhelníková noha): pravý úhel
 * v rohu corner (bottom = y 0, left = x 0), odvěsny = délka a šířka dílce.
 */
export function triangleContour(length: number, width: number, corner: TriangleCorner): Contour {
  const all = {
    'bottom-left': [0, 0],
    'bottom-right': [length, 0],
    'top-right': [length, width],
    'top-left': [0, width],
  };
  const order = ['bottom-left', 'bottom-right', 'top-right', 'top-left'] as const;
  const opposite = order[(order.indexOf(corner) + 2) % 4];
  const points = order.filter((k) => k !== opposite).map((k) => ({ x: all[k][0] ?? 0, y: all[k][1] ?? 0 }));
  return { points, bulges: [0, 0, 0] };
}

export const cabinetSetBoardOutline = defineCommand<{
  cabinetId: string;
  boardId: string;
  contour: ContourIn | null;
}>({
  name: 'cabinet.setBoardOutline',
  label: 'Obrys dílce',
  description:
    'Tvar desky dílce (A3b), vodorovné i svislé – zaoblená bočnice, zaoblit roh bočnice nebo čela (svislá ' +
    'bočnice: x po hloubce, y po výšce): contour = obrys v rovině dílce (x po délce, y po šířce od rohu, mm; ' +
    'bulges = vyboulení úseků, oblouk R200 přes 90° = 0,4142; holes = otvory), null = zpět obdélník. Dílec ' +
    'dostane obalový rozměr (výpis „tvar dle výkresu“), roh se posune o začátek obalu. Deska stolu zůstane odemčená: stůl převezme obal a tvar drží i při další změně rozměrů. Přeorientuje obrys ' +
    'a přečísluje hrany, proto po něm vždy zavolej cabinet.boardEdges (indexy hran, profily a odsazení se ' +
    'vážou na nová čísla). V okně Editoru 2D: cabinet.editBoardOutline a cabinet.applyBoardOutline.',
  group: GROUP,
  params: S.object(
    {
      cabinetId: S.id,
      boardId: { type: 'string' },
      contour: { oneOf: [CONTOUR, { type: 'null' }], description: 'obrys, null = obdélník' },
    },
    ['cabinetId', 'boardId', 'contour'],
  ),
  examples: [
    {
      cabinetId: 'cab1',
      boardId: 'd1',
      contour: {
        points: [
          { x: 0, y: 0 },
          { x: 560, y: 0 },
          { x: 560, y: 2000 },
          { x: 200, y: 2000 },
          { x: 0, y: 1800 },
        ],
        bulges: [0, 0, 0, 0.4142, 0],
      },
    },
  ],
  run(model, p, ctx) {
    const c = cabinetOf(model, p.cabinetId);
    const b = boardWithOutline(boardIn(c, p.boardId), p.contour ? contourIn(p.contour) : null);
    const r = withOutline(model, c, b);
    return { ...r, model: redrawOutlineBlock(r.model, b, ctx) };
  },
});

/** Kresba bloku obrysu (je-li) nahrazená platným obrysem dílce. */
export function redrawOutlineBlock(m: Model, b: Board, ctx: CommandContext): Model {
  // Blok sdílený kopií skříně nebo typem se nepřekreslí – Upravit obrys si pak založí vlastní.
  const id = b.outlineBlockId;
  return id && m.blocks?.[id] && outlineBlockUses(m, id) === 1 ? drawContour(m, id, boardOutline(b), ctx) : m;
}

const same = (a: Contour, b: Contour) =>
  JSON.stringify(storedOutline(a).contour) === JSON.stringify(storedOutline(b).contour);

export const cabinetEditBoardOutline = defineCommand<{ cabinetId: string; boardId: string }>({
  name: 'cabinet.editBoardOutline',
  label: 'Upravit obrys',
  description:
    'Připraví obrys dílce ke kreslení v okně Editoru 2D: blok účelu Obrys dílce (mm modelu, bod vložení = roh ' +
    'dílce, x po délce, y po šířce) s platným obrysem. Kresba bloku zůstane, pokud odpovídá dílci. Pak ' +
    'app.editor {open: "editor2d", blockId} a draft.* s blockId, nakonec cabinet.applyBoardOutline. Vrátí id ' +
    'nového bloku (blockId je i v cabinet.boardEdges).',
  group: GROUP,
  params: S.object({ cabinetId: S.id, boardId: { type: 'string' } }, ['cabinetId', 'boardId']),
  run(model, p, ctx) {
    const c = cabinetOf(model, p.cabinetId);
    const b = boardIn(c, p.boardId);
    const id = b.outlineBlockId;
    const own = id && model.blocks?.[id] && outlineBlockUses(model, id) === 1;
    if (own) {
      const r = outlineBlockCheck(model, id);
      if (r?.ok && same(r.contour, boardOutline(b))) return { model };
      return { model: drawContour(model, id, boardOutline(b), ctx) };
    }
    const blk: Block2D = {
      id: ctx.newId(),
      name: freeBlockName(model, `Obrys ${c.mark || c.name} – ${b.name}`),
      purpose: 'boardOutline',
      units: 'model',
      base: { x: 0, y: 0 },
    };
    const m = putCabinet(putBlock2D(model, blk), {
      ...c,
      boards: c.boards.map((x) => (x.id === b.id ? { ...x, outlineBlockId: blk.id } : x)),
    });
    return { model: drawContour(m, blk.id, boardOutline(b), ctx), created: [blk.id] };
  },
});

export const cabinetApplyBoardOutline = defineCommand<{ cabinetId: string; boardId: string }>({
  name: 'cabinet.applyBoardOutline',
  label: 'Použít obrys dílce',
  description:
    'Uloží obrys dílce z kresby jeho bloku (Editor 2D, stejná kontrola jako profile.apply: uzavřený obrys, ' +
    'bez křížení, otvory uvnitř). Chyba vrátí hlášku s místem a dílec se nezmění. Hotovo v okně to spustí samo.',
  group: GROUP,
  params: S.object({ cabinetId: S.id, boardId: { type: 'string' } }, ['cabinetId', 'boardId']),
  run(model, p) {
    const c = cabinetOf(model, p.cabinetId);
    const b = boardIn(c, p.boardId);
    if (!b.outlineBlockId) fail('invalid', `Dílec ${b.name} nemá kresbu obrysu (cabinet.editBoardOutline)`);
    blockOf2D(model, b.outlineBlockId);
    const r = outlineBlockCheck(model, b.outlineBlockId);
    if (!r?.ok) fail('invalid', (r?.issues ?? []).map((i) => i.message).join('; '));
    return withOutline(model, c, boardWithOutline(b, r.contour));
  },
});
