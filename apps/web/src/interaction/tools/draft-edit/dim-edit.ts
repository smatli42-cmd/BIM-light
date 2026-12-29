// Kóta 2D na ploše (standard ručního kreslení 2.21, pokyny uživatele 2026-12-16): dvojklik otevře u textu pole
// s číslem a Enter změní ROZMĚR (Hodnota kóty DV, draft.setDimValue – posune kótované; kóta bez vazby posune bod
// pod svým koncem). Když není co posunout, nabídne „Přepsat text…“ – přepsání textu je vědomá volba s pravidly
// jádra (<> = skutečná hodnota, jinak bez číslic; draft.setDimText). Jedno pro každou plochu.
import { dimLayout, dimValue, liveDimShape, type Id, type Vec2 } from '@bim-light/core';
import type { Session } from '../../../session/session.ts';
import { dimNumber } from '../../value-edit.ts';
import type { MenuItem } from '../../../session/ui-state.ts';

/** Kóta 2D k úpravě: místo textu (souřadnice vlastníka), hodnota, text a změna rozměru (true = provedeno). */
export interface DraftDimEdit {
  readonly id: Id;
  readonly at: Vec2;
  readonly value: number;
  readonly text: string | null;
  apply(value: number): boolean;
}

export function draftDimEdit(s: Session, id: Id | null): DraftDimEdit | null {
  const d = id ? s.model.drafts[id] : undefined;
  if (!d || d.shape.kind !== 'dim') return null;
  const live = liveDimShape(s.model, d);
  if (live.kind !== 'dim') return null;
  const value = dimValue(live.dim, live.points);
  const lay = dimLayout(live.dim, live.points);
  if (!lay || !Number.isFinite(value)) return null;
  return {
    id: d.id,
    at: lay.textAt,
    value,
    text: d.shape.text ?? null,
    apply: (v) => v > 0 && s.run('draft.setDimValue', { id: d.id, value: v }).ok,
  };
}

const num = (v: number) => String(Math.round(v * 10) / 10).replace('.', ',');

/** Pole pro přepsaný text kóty (vědomá volba; prázdné = skutečná hodnota). */
export function openDimTextEdit(s: Session, e: DraftDimEdit, at: Vec2, surface?: string): void {
  s.valueEdit = {
    ...(surface && { surface }),
    at,
    value: e.text ?? 'cca <>',
    commit: (text) => s.run('draft.setDimText', { id: e.id, text: text.trim() || null }),
  };
  s.changed();
}

/** Položky nabídky kóty 2D: změnit rozměr, přepsat text, vrátit skutečnou hodnotu. */
export function dimMenuItems(s: Session, e: DraftDimEdit, at: Vec2, surface?: string): MenuItem[] {
  return [
    { label: 'Změnit rozměr…', action: () => openDimValueEdit(s, e, () => at, surface) },
    { label: 'Přepsat text…', action: () => openDimTextEdit(s, e, at, surface) },
    {
      label: 'Vrátit skutečnou hodnotu',
      disabled: !e.text,
      why: 'Text kóty není přepsaný',
      action: () => s.run('draft.setDimText', { id: e.id, text: null }),
    },
  ];
}

/** Pole čísla kóty nad plátnem (půdorys, řez, výkres – Overlays › ValueEditor); nejde-li to, nabídka textu. */
export function openDimValueEdit(
  s: Session,
  e: DraftDimEdit,
  toScreen: (p: Vec2) => Vec2,
  surface?: string,
): void {
  const at = toScreen(e.at);
  s.valueEdit = {
    ...(surface && { surface }),
    at,
    value: num(e.value),
    commit: (text) => {
      const v = dimNumber(s, text);
      if (v === null || e.apply(v)) return;
      s.menu = {
        ...(surface && { surface }),
        title: 'Kóta není navázaná – rozměr nelze změnit',
        at,
        items: [{ label: 'Přepsat text…', action: () => openDimTextEdit(s, e, at, surface) }],
      };
      s.changed();
    },
  };
  s.changed();
}

/** Nabídka kóty 2D na levý klik (tlačítko ⋯ u textu) i na pravé tlačítko – jedna pro každou plochu. */
export function openDimMenu(s: Session, e: DraftDimEdit, at: Vec2, surface?: string): void {
  s.menu = { ...(surface && { surface }), title: 'Kóta 2D', at, items: dimMenuItems(s, e, at, surface) };
  s.changed();
}
