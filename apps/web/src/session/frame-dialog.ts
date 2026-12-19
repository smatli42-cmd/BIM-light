// Okno nastavení krovu (koncepce rozhraní část 1 bod 3): která střecha má otevřené okno průvodce.
// Stav rozhraní, ne data modelu; otevírá ho info box střechy, dvojklik na střechu / trám krovu a Ctrl+T.
import { findRoof, type Id } from '@bim-light/core';
import type { Session } from './session.ts';
import { openWindowEditor, selectedWindowType } from './window-state.ts';
import { openCabinetEditor } from './section-windows.ts';
import { flag } from '../flags.ts';
import { openAssemblyEditor, selectedAssembly } from './assembly-editor.ts';

const open = new WeakMap<Session, Id>();

export const frameDialogRoof = (s: Session): Id | null => open.get(s) ?? null;

export function openFrameDialog(s: Session, roofId: Id) {
  open.set(s, roofId);
  s.changed();
}

export function closeFrameDialog(s: Session) {
  open.delete(s);
  s.changed();
}

/** Střecha vybraného prvku: vybraná střecha, nebo střecha generátoru vybraného trámu. */
export function selectedFrameRoof(s: Session): Id | null {
  const roofId = s.selection.roofs.length === 1 ? s.selection.roofs[0] : undefined;
  if (roofId && findRoof(s.model, roofId)) return roofId;
  const beamId = s.selection.beams.length === 1 ? s.selection.beams[0] : undefined;
  const beam = beamId ? s.model.elements[beamId] : undefined;
  const gen = beam?.category === 'beam' ? beam.generator?.generatorId : undefined;
  return (gen && s.model.roofFrames[gen]?.roofId) || null;
}

/** Dvojklik / Ctrl+T: otevře okno nastavení krovu vybrané střechy (nebo trámu z generátoru). */
export function openSelectedSettings(s: Session): boolean {
  // Okno / dveře: editor okna (katalog okna-dveře 23).
  const windowType = selectedWindowType(s);
  if (windowType) return (openWindowEditor(s, windowType), true);
  // Celá sestava: editor sestavy (A5d, přepínač editor-sestavy).
  const asm = flag('editor-sestavy') ? selectedAssembly(s) : null;
  if (asm) return (openAssemblyEditor(s, asm.id), true);
  // Skříň: editor skříně (navrh-editor-skrine 2.1 – dvojklik na skříň).
  const cab = s.selection.sole('cabinetIds');
  if (cab) return (openCabinetEditor(s, cab), true);
  const roofId = selectedFrameRoof(s);
  if (!roofId) return false;
  openFrameDialog(s, roofId);
  return true;
}
