// Obrys dílu vlastní šablony v okně Editoru 2D (PS7): Kreslit obrys… založí pracovní blok a otevře okno, Hotovo
// uloží obrys do dílu (itemTemplate.applyOutline) a blok zmizí, Zahodit vrátí vše. Celé kreslení je jeden krok
// Zpět. Který díl se kreslí, drží sezení – v datech po něm nic nezůstane.
import {
  outlineFrame,
  type CustomTemplate,
  type Id,
  type Model,
  type OutlineFrame,
  type PartDef,
} from '@bim-light/core';
import { editor2dPart, openEditor2D } from './editor2d.ts';
import type { Session } from './session.ts';

/** Otevře obrys dílu v Editoru 2D; false = díl není vytažený obrys. */
export function editPartOutline(s: Session, templateId: Id, partId: string): boolean {
  const from = s.editor.mark();
  const before = s.model.itemTemplates[templateId];
  if (!before) return false;
  const r = s.run('itemTemplate.editOutline', { id: templateId, partId });
  const blockId = r.ok ? r.created[0] : undefined;
  return !!blockId && openEditor2D(s, blockId, { templateId, partId, from, before });
}

/** Šablona a díl, jehož obrys je v okně Editoru 2D. */
export function outlinedPart(s: Session): { t: CustomTemplate; p: PartDef } | null {
  const at = editor2dPart(s);
  const t = at && s.model.itemTemplates[at.templateId];
  const p = t && t.parts.find((x) => x.id === at.partId);
  return t && p ? { t, p } : null;
}

const cache = new WeakMap<Model, OutlineFrame | null>();

/** Rám a ostatní díly pod kresbou; jednou na stav modelu, ne při každém pohybu myši. */
export function outlineUnderlay(s: Session): OutlineFrame | null {
  const o = outlinedPart(s);
  if (!o) return null;
  const known = cache.get(s.model);
  if (known !== undefined) return known;
  const f = outlineFrame(o.t, o.p, s.model.profiles);
  cache.set(s.model, f);
  return f;
}

/** Rám dílu pro přichycení: rohy a hrany, ať obrys jde kreslit přesně do rozměru dílu. */
export function outlineRect(s: Session) {
  const f = outlineUnderlay(s);
  return f && { x: 0, y: 0, w: f.w.value, h: f.h.value, label: 'roh dílu' };
}
