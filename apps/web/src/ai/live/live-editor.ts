// Přepnutí editorů typu okna pro AI (nástroj app_editor, připomínka uživatele 2026-12-10): stejná funkce jako
// sekce Členění v Editoru typů (`graphic`) a ostatní sekce (`types`); okno Editoru 2D nad blokem (ED2). Mění jen to, co
// program ukazuje, model ani Zpět ne.
import type { ToolReply } from '@bim-light/core';
import { editLock } from '../../session/edit-lock.ts';
import type { Session } from '../../session/session.ts';
import { openAssemblyEditor, windowAssembly } from '../../session/assembly-editor.ts';
import { closeEditor2D, editor2dBlock, openEditor2D } from '../../session/editor2d.ts';
import { openCabinetEditor, windowCabinet } from '../../session/section-windows.ts';
import { openTemplateEditor, windowTemplate } from '../../session/template-editor.ts';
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

/** Editor celé sestavy nábytku (A5d akceptační list 8). */
function assemblyEditor(s: Session, id: unknown): ToolReply {
  if (typeof id !== 'string' || !s.model.furnitureAssemblies[id])
    return fail('unknown-assembly', 'Nábytková sestava nenalezena – zadej assemblyId (assembly_list).');
  openAssemblyEditor(s, id);
  return { ok: true, data: { assemblyId: windowAssembly(s, s.active)?.id ?? null } };
}

/** Editor vlastní šablony nábytku (PS6); neznámé id vypíše šablony projektu. */
function templateEditor(s: Session, id: unknown): ToolReply {
  if (typeof id !== 'string' || !s.model.itemTemplates[id]) {
    const all = Object.values(s.model.itemTemplates).map((t) => `${t.id} = ${t.name}`);
    return fail(
      'unknown-template',
      `Šablona nenalezena – zadej templateId. Šablony projektu: ${all.join(', ') || 'žádné'}.`,
    );
  }
  openTemplateEditor(s, id);
  return { ok: true, data: { templateId: windowTemplate(s, s.active)?.id ?? null } };
}

/** Okno Editoru 2D nad blokem (ED2); editor2d-close = Hotovo. */
function editor2d(s: Session, open: unknown, id: unknown): ToolReply {
  // S otevřeným Editorem 2D AI nezapisuje (RD-28), rozdělaná dávka by v něm uvázla.
  if (editLock(s)) return fail('busy', 'Běží dávka úprav – Editor 2D otevři až po ai_batch commit.');
  if (open === 'editor2d-close') {
    // Blok profilu: Hotovo spustí profile.apply; chyba obrysu nechá okno otevřené (ED5).
    if (editor2dBlock(s) && !closeEditor2D(s, true))
      return fail('profile-invalid', 'Obrys profilu má chybu – profile.list › check.issues; oprav kresbu.');
    return { ok: true, data: { blockId: null } };
  }
  if (typeof id !== 'string' || !s.model.blocks?.[id])
    return fail('unknown-block', 'Blok nenalezen – zadej blockId (block_list).');
  if (!openEditor2D(s, id)) return fail('unknown-block', 'Blok nenalezen – zadej blockId (block_list).');
  return { ok: true, data: { blockId: editor2dBlock(s) } };
}

export function liveEditor(s: Session, args: Record<string, unknown>): ToolReply {
  if (args['open'] === 'cabinet') return cabinetEditor(s, args['cabinetId']);
  if (args['open'] === 'assembly') return assemblyEditor(s, args['assemblyId']);
  if (args['open'] === 'itemTemplate') return templateEditor(s, args['templateId']);
  if (args['open'] === 'editor2d' || args['open'] === 'editor2d-close')
    return editor2d(s, args['open'], args['blockId']);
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
