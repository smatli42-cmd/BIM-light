// Pohledy editoru skříně (docs/navrh-editor-skrine.md, E1): čelo (pohled zepředu) a svislý řez skříní jako
// dočasný řez – neukládá se, kreslí ho stejné jádro jako řezy projektu (section/draw.ts, cabinet/section.ts),
// takže editor ukazuje skříň i s okolím (stěna, podlaha, šikmina). Měřítko 1 : 20, podrobnost jemná
// (Rozhodl Code editoru 5).
import { newSection } from '../commands/section/shape.ts';
import type { Drawing } from '../drawing/primitives.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { drawSection } from '../section/draw.ts';
import { effectiveFrame, toFrame } from '../section/frame.ts';
import type { Vec2 } from '../geometry/index.ts';
import { cabinetSolids } from './solids.ts';
import type { Section } from '../section/types.ts';
import { cabinetBox, cabinetFrame, toPlan } from './frame.ts';
import type { Cabinet } from './types.ts';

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
 * ve vzdálenosti `at` od levého boku (výchozí střed), díváme se doprava.
 */
export function cabinetEditorSection(m: Model, c: Cabinet, view: CabinetEditorView, at?: number): Section {
  const f = cabinetFrame(m, c);
  const k = cabinetBox(c);
  const z0 = m.storeys[c.storeyId]?.elevation ?? 0;
  // Horní okraj nad skříní i s odsazením od podlaží (f.z0 = podlaží + odsazení).
  const range = { bottom: z0 - 300, top: Math.max(f.z0 + k.z + k.dz + 600, z0 + 3000) };
  const shape =
    view === 'front'
      ? {
          start: toPlan(f, k.x - MARGIN, k.y - AHEAD),
          end: toPlan(f, k.x + k.dx + MARGIN, k.y - AHEAD),
          depth: AHEAD + k.dy + 300,
        }
      : {
          start: toPlan(f, k.x + (at ?? k.dx / 2), k.y + k.dy + MARGIN),
          end: toPlan(f, k.x + (at ?? k.dx / 2), k.y - MARGIN),
          depth: k.dx - (at ?? k.dx / 2) + 300,
        };
  const s = newSection(m, EDITOR_SECTION_ID, 'section', {
    ...shape,
    direction: 'left',
    range,
    scale: EDITOR_SCALE,
    mark: 'E',
    name: `${c.mark} – ${view === 'front' ? 'čelo' : 'řez'}`,
  });
  return { ...s, local: { ...s.local, detail: 'fine' } };
}

/** Kresba pohledu editoru (u = vodorovně po výkrese, y = výška nad ±0). */
export function drawCabinetEditorView(
  m: Model,
  cabinetId: Id,
  view: CabinetEditorView,
  at?: number,
): Drawing {
  const c = m.cabinets?.[cabinetId];
  if (!c) return { scale: EDITOR_SCALE, primitives: [], skipped: [] };
  const s = cabinetEditorSection(m, c, view, at);
  return drawSection({ ...m, sections: { ...m.sections, [s.id]: s } }, s.id);
}

/** Obdélník dílce v pohledu editoru (u, výška) a nejbližší hloubka za rovinou (výběr dílce klikem). */
export interface EditorBoardRect {
  readonly boardId: string;
  readonly ring: Vec2[];
  readonly near: number;
  readonly far: number;
}

/** Obdélníky dílců v pohledu editoru (zaklopení `cover` je odvozené, vybrat nejde). */
export function editorBoardRects(
  m: Model,
  c: Cabinet,
  view: CabinetEditorView,
  at?: number,
): EditorBoardRect[] {
  const f = effectiveFrame(m.sectionPresets, cabinetEditorSection(m, c, view, at));
  const by = new Map<string, { u: number[]; z: number[]; d: number[] }>();
  for (const x of cabinetSolids(m, c)) {
    if (x.boardId === 'cover') continue;
    const acc = by.get(x.boardId) ?? { u: [], z: [], d: [] };
    for (const p of x.faces.flat()) {
      const q = toFrame(f, p);
      acc.u.push(q.u);
      acc.d.push(q.d);
      acc.z.push(p.z);
    }
    by.set(x.boardId, acc);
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
      return { boardId, ring, near: Math.min(...a.d), far: Math.max(...a.d) };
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
  const hit = editorBoardRects(m, c, view, at).filter(({ ring }) => {
    const [a, b] = [ring[0] as Vec2, ring[2] as Vec2];
    return p.x >= a.x - tol && p.x <= b.x + tol && p.y >= a.y - tol && p.y <= b.y + tol;
  });
  return (
    hit.reduce<EditorBoardRect | null>((best, r) => (!best || r.near < best.near ? r : best), null)
      ?.boardId ?? null
  );
}
