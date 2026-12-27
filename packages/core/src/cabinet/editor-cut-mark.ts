// Značka řezu editoru skříně v půdorysu a v čele (připomínka uživatele 2026-12-27: „není vidět, kam směřuje pohled“):
// tatáž značka jako na výkrese (section/mark.ts) – tlusté konce a šipky ve směru pohledu, bez písmene.
import type { Primitive } from '../drawing/primitives.ts';
import type { Vec2 } from '../geometry/index.ts';
import type { Model } from '../model/types.ts';
import { drawSectionMark, markGraphics } from '../section/mark.ts';
import type { Section, SectionDirection } from '../section/types.ts';
import { editorCutOf } from './editor-cut.ts';
import { cabinetEditorSection } from './editor-view.ts';
import { cabinetBox } from './frame.ts';
import type { Cabinet } from './types.ts';
import { viewMap } from './user-dims.ts';

export interface EditorCutMarkSpec {
  /** Přesah čáry za skříň v mm: pod ní (před čelo) a nad ní (za záda). */
  readonly before: number;
  readonly after: number;
  /** Měřítko značky: mm modelu na 1 mm papíru. */
  readonly scale: number;
  /** Poloha od levého boku; chybí = uložená. */
  readonly at?: number;
}

/** Čára řezu v souřadnicích kresby pohledu editoru: od čela dozadu (půdorys), odspodu nahoru (čelo). */
export function editorCutLine(
  m: Model,
  c: Cabinet,
  view: 'front' | 'plan',
  p: Omit<EditorCutMarkSpec, 'scale'>,
): [Vec2, Vec2] {
  const k = cabinetBox(c);
  const x = k.x + (p.at ?? editorCutOf(c));
  const [lo, hi] = view === 'plan' ? [k.y, k.y + k.dy] : [k.z, k.z + k.dz];
  const { to } = viewMap(m, c, view);
  return [to({ x, y: lo - p.before }), to({ x, y: hi + p.after })];
}

/** Kam se řez editoru dívá při pohledu na čelo; stejně i od směru čáry `editorCutLine`. */
export const editorCutLook = (): SectionDirection => 'left';
export const CUT_LOOK_NAMES: Readonly<Record<SectionDirection, string>> = {
  left: 'pohled doleva',
  right: 'pohled doprava',
};

/** Značka řezu v pohledu editoru; čára mezi konci jen v půdorysu, v čele by rušila kresbu (jako ve výkresu kusu). */
export function editorCutMark(
  m: Model,
  c: Cabinet,
  view: 'front' | 'plan',
  p: EditorCutMarkSpec,
): Primitive[] {
  const base = cabinetEditorSection(m, c, 'section', p.at);
  const on = { visible: true };
  const s: Section = {
    ...base,
    points: editorCutLine(m, c, view, p),
    direction: editorCutLook(),
    local: {
      ...base.local,
      items: {
        ...base.local.items,
        ...{ 'section.markArrow': on, 'section.markLine': on },
        // Konce kratší než na výkrese: nad a pod skříní jsou kóty.
        'section.markEnd': { visible: true, options: { size: 4 } },
        'section.markLetter': { visible: false },
      },
    },
  };
  return drawSectionMark(s, markGraphics(m, s, s), p.scale, [], view === 'front');
}
