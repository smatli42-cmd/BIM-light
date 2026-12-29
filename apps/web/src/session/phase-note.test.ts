// Nový prvek skrytý fází pohledu se ohlásí (zkušební stavby 2026-12-29, nález 2-2).
import { describe, expect, it } from 'vitest';
import { Session } from './session.ts';

/** Sezení s pohledem ve fázi `phase` a stěnou založenou se stavem `status`; vrací texty hlášek. */
function draw(phase: string | null, status: string): string[] {
  const s = new Session();
  const combos = Object.values(s.model.display.overrideCombinations);
  const filterId = combos.find((c) => c.name === phase)?.id ?? null;
  s.run('view.setPhaseFilter', { viewId: s.view.id, filterId });
  const path = { kind: 'line', start: { x: 0, y: 0 }, end: { x: 6000, y: 0 } };
  expect(s.run('wall.create', { storeyId: s.storeyId, typeId: s.wallTypeId, path, status }).ok).toBe(true);
  return s.toasts.map((t) => t.text);
}

describe('zkušební stavby 2-2: nový prvek, který fáze pohledu nekreslí', () => {
  it('nová stěna ve „Stávajícím stavu“: hláška řekne proč není vidět', () => {
    const [text = ''] = draw('Fáze – stávající stav', 'new');
    expect(text).toContain('stavem „nový“');
    expect(text).toContain('fáze „stávající stav“ nekreslí');
  });

  it('bouraná stěna v „Novém stavu“ také', () => {
    expect(draw('Fáze – nový stav', 'demolished')).toHaveLength(1);
  });

  it('co vidět je, hlášku nemá; bez fáze nikdy', () => {
    expect(draw('Fáze – stávající stav', 'existing')).toEqual([]);
    expect(draw('Fáze – srovnávací', 'new')).toEqual([]);
    expect(draw(null, 'new')).toEqual([]);
  });
});
