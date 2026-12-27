// Pohledy editoru skříně (docs/navrh-editor-skrine.md, E1): čelo (pohled zepředu) a svislý řez skříní jako
// dočasný řez – neukládá se, kreslí ho stejné jádro jako řezy projektu (section/draw.ts, cabinet/section.ts),
// z kresby zůstane jen skříň (připomínka uživatele 2026-12-11 / 2). Měřítko 1 : 20, podrobnost jemná
// (Rozhodl Code editoru 5).
import { isLegId } from './leg-solids.ts';
import { isRailId } from './rails.ts';
import { isRailHolder } from './rail-solids.ts';
import { newSection } from '../commands/section/shape.ts';
import type { Drawing } from '../drawing/primitives.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { drawSection } from '../section/draw.ts';
import { drawView } from '../view/draw-view.ts';
import { effectiveFrame, toFrame } from '../section/frame.ts';
import type { Vec2 } from '../geometry/index.ts';
import { editorCutLook, editorCutOf } from './editor-cut.ts';
import { editorBoardsAt } from './editor-pick.ts';
import { cabinetSolids } from './solids.ts';
import { fittingPickId, isFittingId } from './fittings.ts';
import { partPickId, pickFaces } from './part-pick.ts';
import type { Section } from '../section/types.ts';
import { cabinetBox, cabinetFrame, toPlan } from './frame.ts';
import type { Board, Cabinet } from './types.ts';
import { isDerivedCutout, type Cutout } from '../cutout/types.ts';
import { faceOf, slotOf } from '../item/mount-types.ts';
import { itemsOnCabinet } from './item-fittings.ts';
import type { Item } from '../item/types.ts';
import type { View } from '../view/types.ts';

export type CabinetEditorView = 'front' | 'section';
export const CABINET_EDITOR_VIEWS: readonly CabinetEditorView[] = ['front', 'section'];

/** Id dočasného řezu editoru (v uloženém modelu nikdy není). */
export const EDITOR_SECTION_ID = '__cabinet-editor';
export const EDITOR_SCALE = 20;

/** Odstup roviny pohledu před čelem a přesah čáry řezu za skříň (mm). */
const AHEAD = 600;
const MARGIN = 400;

/**
 * Dočasný řez editoru: `front` = rovina před čelem, díváme se dozadu; `section` = svislý řez napříč skříní
 * ve vzdálenosti `at` od levého boku (výchozí uložený řez editoru, jinak střed); doleva je čelo na
 * výkrese vlevo a záda vpravo (schválená maketa okna), doprava obráceně.
 */
export function cabinetEditorSection(m: Model, c: Cabinet, view: CabinetEditorView, at?: number): Section {
  const f = cabinetFrame(m, c);
  const k = cabinetBox(c);
  const z0 = m.storeys[c.storeyId]?.elevation ?? 0;
  // Horní okraj nad skříní i s odsazením od podlaží (f.z0 = podlaží + odsazení).
  const range = { bottom: z0 - 300, top: Math.max(f.z0 + k.z + k.dz + 600, z0 + 3000) };
  const cut = at ?? editorCutOf(c);
  const look = view === 'front' ? 'left' : editorCutLook(c);
  const shape =
    view === 'front'
      ? {
          start: toPlan(f, k.x - MARGIN, k.y - AHEAD),
          end: toPlan(f, k.x + k.dx + MARGIN, k.y - AHEAD),
          depth: AHEAD + k.dy + 300,
        }
      : {
          start: toPlan(f, k.x + cut, k.y - MARGIN),
          end: toPlan(f, k.x + cut, k.y + k.dy + MARGIN),
          depth: (look === 'left' ? cut : k.dx - cut) + 300,
        };
  const s = newSection(m, EDITOR_SECTION_ID, 'section', {
    ...shape,
    direction: look,
    range,
    scale: EDITOR_SCALE,
    mark: 'E',
    name: `${c.mark} – ${view === 'front' ? 'čelo' : 'řez'}`,
  });
  // Izolace skříně (připomínka uživatele: „rozpadlá kresba“): okolí (střecha podkroví, stěny) by jinak mezi
  // rovinou pohledu a skříní zakrylo hrany dílců, i když se samo nekreslí. Ořez šikminou počítá celý model.
  return {
    ...s,
    // Celková hloubka v řezu editoru vždy (položka stylu je výchozí vypnutá – připomínka uživatele 2026-12-12).
    // Rámeček nesedící niky spotřebiče jen v editoru (připomínka uživatele 2026-12-14, výchozí vypnutý).
    local: {
      ...s.local,
      detail: 'fine',
      items: {
        ...s.local.items,
        'cabinet.viewDims': { visible: true },
        'cabinet.viewNiche': { visible: true },
      },
    },
    temporary: { mode: 'isolate', elementIds: editorElementIds(m, c.id) },
  };
}

/**
 * Prvky kresby editoru: skříň, spotřebiče v jejích přihrádkách a předměty na jejích dílcích (J3) (připomínka uživatele 2026-12-14: „v editoru
 * netuším, jak skříň vypadá“) – kreslí je stejné jádro jako pohled a řez modelu.
 */
export const editorElementIds = (m: Model, cabinetId: Id): Id[] => [
  cabinetId,
  ...editorItems(m, cabinetId).map((it) => it.id),
];

/** Předměty, které editor ukáže se skříní (kresba i 3D): spotřebiče v přihrádkách, kusy na dílcích (J3) a na stěně za ní. */
export const editorItems = (m: Model, cabinetId: Id): Item[] => [
  ...Object.values(m.items ?? {}).filter((it) => slotOf(it)?.cabinetId === cabinetId),
  ...itemsOnCabinet(m, cabinetId),
  ...Object.values(m.items ?? {}).filter((it) => isBehind(it, cabinetId)),
];

/** Panel na stěně za skříní. */
const isBehind = (it: Item, cabinetId: Id): boolean => {
  const h = faceOf(it)?.host;
  return !!h && 'behind' in h && h.behind === cabinetId;
};

/** Pohled editoru i s půdorysem (malý pohled vedle čela a řezu). */
export type CabinetEditorDrawing = CabinetEditorView | 'plan';

/** Jen primitiva skříně (připomínka uživatele 2026-12-11 / 2: v editoru bez stěn, desek a střechy). */
// Automatické kóty v editoru jen hlavní (rozhodnutí uživatele 2026-12-11 – 5): čelo žádné (šířku a výšku
// kreslí editor sám jako kóty-políčka), řez jen celkovou hloubku (stejně jako editorAutoDims).
const onlyCabinet = (d: Drawing, id: Id, ids: readonly Id[], front = false): Drawing => ({
  ...d,
  primitives: d.primitives.filter((p) => {
    const dim = p.source.dimensionId;
    if (!dim) return ids.includes(p.source.elementId ?? '');
    return dim.startsWith(`cabinet:${id}/`) && !front && dim.includes(':celková-š');
  }),
});

/** Půdorys jen s kusy editoru: okolní nábytek skříň nezakryje a horní skříňka se kreslí plně. */
function alonePlan(m: Model, v: View, ids: readonly Id[]): Model {
  const items = { ...v.local.items, 'furniture.above': { options: { mode: 'cover' } } };
  const view: View = { ...v, local: { ...v.local, items }, temporary: { mode: 'isolate', elementIds: ids } };
  return { ...m, views: { ...m.views, [v.id]: view } };
}

/**
 * Kresba pohledu editoru (u = vodorovně po výkrese, y = výška nad ±0): jen skříň – okolí (stěny, desky,
 * střecha) editor neukazuje, šikminu ukáže zaklopení nebo ořez dílců. Půdorys = první pohled podlaží skříně.
 */
export function drawCabinetEditorView(
  m: Model,
  cabinetId: Id,
  view: CabinetEditorDrawing,
  at?: number,
): Drawing {
  const c = m.cabinets?.[cabinetId];
  const none = { scale: EDITOR_SCALE, primitives: [], skipped: [] };
  if (!c) return none;
  if (view === 'plan') {
    const v = Object.values(m.views).find((x) => x.storeyId === c.storeyId);
    if (!v) return none;
    const ids = editorElementIds(m, cabinetId);
    return onlyCabinet(drawView(alonePlan(m, v, ids), v.id), cabinetId, ids);
  }
  const s = cabinetEditorSection(m, c, view, at);
  const d = drawSection({ ...m, sections: { ...m.sections, [s.id]: s } }, s.id);
  return onlyCabinet(d, cabinetId, editorElementIds(m, cabinetId), view === 'front');
}

/** Obdélník dílce v pohledu editoru (u, výška) a nejbližší hloubka za rovinou (výběr dílce klikem). */
export interface EditorBoardRect {
  readonly boardId: string;
  readonly ring: Vec2[];
  readonly near: number;
  readonly far: number;
  /** Díl, jehož obal je větší než tvar (noha, lub, podnož, lišta): plochy, na které platí klik. */
  readonly faces?: readonly (readonly Vec2[])[];
}

/** Obdélníky dílců v pohledu editoru (zaklopení `cover` je odvozené, vybrat nejde). */
export function editorBoardRects(
  m: Model,
  c: Cabinet,
  view: CabinetEditorView,
  at?: number,
): EditorBoardRect[] {
  const f = effectiveFrame(m.sectionPresets, cabinetEditorSection(m, c, view, at));
  const by = new Map<string, { u: number[]; z: number[]; d: number[]; faces: Vec2[][] }>();
  for (const x of cabinetSolids(m, c)) {
    // Kování ne; šatní tyč ano – jde vybrat jako dílec (připomínka uživatele 2026-12-11 / 10).
    // Kování na dílcích (E4b) se vybírá celé (`fit:<id>`), ne po položkách.
    // Nohy, luby a lišty z profilu a vlastní podnož také celé (part-pick.ts).
    const part = partPickId(x.boardId);
    const id = part ?? (isFittingId(x.boardId) ? fittingPickId(x.boardId) : x.boardId);
    if (id === 'cover' || (id.includes(':') && !part && ![isRailId, isLegId, isFittingId].some((f) => f(id))))
      continue;
    // Držáky tyče přesahují její profil – výběr a kóty drží obal celé tyče, seříznutou její zbytek.
    const whole = x.clipped ? null : x.bulk;
    if (isRailHolder(x)) continue;
    const acc = by.get(id) ?? { u: [], z: [], d: [], faces: [] };
    for (const p of (whole ?? x.faces).flat()) {
      const q = toFrame(f, p);
      acc.u.push(q.u);
      acc.d.push(q.d);
      acc.z.push(p.z);
    }
    if (part)
      for (const face of pickFaces(x)) acc.faces.push(face.map((p) => ({ x: toFrame(f, p).u, y: p.z })));
    by.set(id, acc);
  }
  return [...by]
    .map(([boardId, a]) => {
      const [u0, u1, z0, z1] = [Math.min(...a.u), Math.max(...a.u), Math.min(...a.z), Math.max(...a.z)];
      const ring = [
        { x: u0, y: z0 },
        { x: u1, y: z0 },
        { x: u1, y: z1 },
        { x: u0, y: z1 },
      ];
      return {
        boardId,
        ring,
        near: Math.min(...a.d),
        far: Math.max(...a.d),
        ...(a.faces.length && { faces: a.faces }),
      };
    })
    .filter((r) => r.far > -0.5); // dílec celý před rovinou (za zády pozorovatele) není vidět
}

/** Dílec pod bodem pohledu editoru: nejbližší k pozorovateli (dvířka před policí); null = žádný. */
export function editorBoardAt(
  m: Model,
  c: Cabinet,
  view: CabinetEditorView,
  p: Vec2,
  tol = 0,
  at?: number,
): string | null {
  return editorBoardsAt(m, c, view, p, tol, at)[0] ?? null;
}

/** Výřezy, které editor obtahuje pomocnou barvou: jen ruční; výřez doplňku kreslí doplněk (připomínka 2026-12-18). */
export const aidCutouts = (b: Board): readonly Cutout[] =>
  (b.cutouts ?? []).filter((x) => !isDerivedCutout(x));
