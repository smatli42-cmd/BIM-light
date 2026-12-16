// Dvojklik na kótu 2D otevře u jejího textu pole s číslem (standard ručního kreslení 2.21, pokyn uživatele
// 2026-12-16; AutoCAD / Archicad: číslo kóty se přepíše přímo). Enter = totéž co Hodnota kóty (DV, příkaz
// draft.setDimValue): navázaná kóta posune kótované; kóta bez vazby jen přepíše text. Jedno pro každou plochu.
import { dimLayout, dimText, dimValue, liveDimShape, parseNumber, type Id, type Vec2 } from '@bim-light/core';
import type { Session } from '../../../session/session.ts';

/** Kóta 2D k přepsání: místo textu (souřadnice vlastníka), dnešní hodnota a provedení nové. */
export interface DraftDimEdit {
  readonly id: Id;
  readonly at: Vec2;
  readonly value: number;
  apply(value: number): void;
}

export function draftDimEdit(s: Session, id: Id | null): DraftDimEdit | null {
  const d = id ? s.model.drafts[id] : undefined;
  if (!d || d.shape.kind !== 'dim') return null;
  const live = liveDimShape(s.model, d);
  if (live.kind !== 'dim') return null;
  const value = dimValue(live.dim, live.points);
  const lay = dimLayout(live.dim, live.points);
  if (!lay || !Number.isFinite(value)) return null;
  const linked = !!d.shape.refs?.length;
  const shape = d.shape;
  return {
    id: d.id,
    at: lay.textAt,
    value,
    apply(v) {
      if (!(v > 0)) return;
      if (linked) return void s.run('draft.setDimValue', { id: d.id, value: v });
      // Kóta bez vazby nemá co posunout: přepíše se jen text (AutoCAD přepsání textu kóty).
      s.run('draft.update', { draftIds: [d.id], shape: { ...shape, text: dimText(shape.dim, v) } });
    },
  };
}

/** Pole čísla kóty v liště nad plátnem (půdorys, řez, výkres – Overlays › ValueEditor). */
export function openDimValueEdit(s: Session, e: DraftDimEdit, toScreen: (p: Vec2) => Vec2): void {
  s.valueEdit = {
    at: toScreen(e.at),
    value: String(Math.round(e.value * 10) / 10).replace('.', ','),
    commit: (text) => e.apply(parseNumber(text)),
  };
  s.changed();
}
