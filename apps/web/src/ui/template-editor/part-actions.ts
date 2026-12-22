// Akce s vybraným dílem, společné pro paletu, nabídku dílu a klávesy: kopie, smazání, zrcadlení, opakování.
import { repeatStep, type CustomTemplate, type PartDef } from '@bim-light/core';
import type { Session } from '../../session/session.ts';
import { pickPart, setTemplateUi, templateUi, type PartSection } from '../../session/template-editor.ts';

export function duplicatePart(s: Session, t: CustomTemplate, p: PartDef) {
  const r = s.run('itemTemplate.duplicatePart', { id: t.id, partId: p.id });
  const partId = r.ok ? r.output?.partId : undefined;
  if (typeof partId === 'string') pickPart(s, t.id, partId);
}

export function removePart(s: Session, t: CustomTemplate, p: PartDef) {
  if (!s.run('itemTemplate.removePart', { id: t.id, partId: p.id }).ok) return;
  const { draft } = templateUi(t.id);
  setTemplateUi(s, t.id, { part: null, draft: draft?.path.startsWith(`parts.${p.id}.`) ? null : draft });
}

export const showSection = (s: Session, t: CustomTemplate, k: PartSection) =>
  setTemplateUi(s, t.id, { partOpen: new Set([...templateUi(t.id).partOpen, k]) });

/** Zrcadlí díl do šířky; podruhé zrcadlení zruší (druhý směr je v panelu). */
export function toggleMirror(s: Session, t: CustomTemplate, p: PartDef) {
  if (s.run('itemTemplate.setPart', { id: t.id, partId: p.id, mirror: p.mirror ? null : 'x' }).ok)
    showSection(s, t, 'rep');
}

/** Zapne opakování (dva kusy do hloubky), nebo ho zruší. */
export function toggleRepeat(s: Session, t: CustomTemplate, p: PartDef) {
  const repeat = p.repeat ? null : { count: 2, dy: repeatStep(t, p.id, 'y') };
  if (s.run('itemTemplate.setPart', { id: t.id, partId: p.id, repeat }).ok) showSection(s, t, 'rep');
}
