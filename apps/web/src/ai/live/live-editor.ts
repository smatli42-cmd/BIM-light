// Přepnutí editorů typu okna pro AI (nástroj app_editor, připomínka uživatele 2026-12-10): stejná funkce jako
// tlačítka ⇄ v grafickém editoru a v editoru typů. Mění jen to, co program ukazuje, model ani Zpět ne.
import type { ToolReply } from '@bim-light/core';
import type { Session } from '../../session/session.ts';
import { openCabinetEditor, windowCabinet } from '../../session/section-windows.ts';
import { openWindowEditorKind, selectedWindowType, switchWindowEditor } from '../../session/window-state.ts';

const fail = (code: string, message: string): ToolReply => ({ ok: false, error: { code, message } });
const TARGETS = ['types', 'graphic', 'none'] as const;

/** Editor skříně v aktivním okně (navrh-editor-skrine 2.1). */
function cabinetEditor(s: Session, id: unknown): ToolReply {
  if (typeof id !== 'string' || !s.model.cabinets?.[id])
    return fail('unknown-cabinet', 'Skříň nenalezena – zadej cabinetId (cabinet_list).');
  openCabinetEditor(s, id);
  return { ok: true, data: { cabinetId: windowCabinet(s, s.active) } };
}

export function liveEditor(s: Session, args: Record<string, unknown>): ToolReply {
  if (args['open'] === 'cabinet') return cabinetEditor(s, args['cabinetId']);
  const to = TARGETS.find((t) => t === args['open']);
  if (!to) return fail('invalid', 'open: types | graphic | none');
  const given = args['typeId'];
  if (given !== undefined && typeof given !== 'string') return fail('invalid', 'typeId: id typu okna');
  const typeId = given ?? openWindowEditorKind(s).typeId ?? selectedWindowType(s);
  if (to !== 'none' && (!typeId || !s.model.windowTypes[typeId]))
    return fail('unknown-type', 'Typ okna nenalezen – zadej typeId (windowType_list), nebo vyber okno.');
  switchWindowEditor(s, to, typeId ?? '');
  return { ok: true, data: openWindowEditorKind(s) };
}
