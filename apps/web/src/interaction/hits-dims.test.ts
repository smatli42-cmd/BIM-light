// Trvalé kóty na obrazovce a jejich zámky (revize 54-2): rozložení se bere z mezipaměti jádra, na obrazovku
// se převádí při každém dotazu – po posunu a zoomu musí sedět na místě, po změně modelu odpovídat modelu.
import { workCounts, workSince } from '@bim-light/core';
import { describe, expect, it } from 'vitest';
import type { Session } from '../session/session.ts';
import { setLayout, setWindowView, activate } from '../session/windows.ts';
import { at, attachPlan, houseSession } from '../testing/house-session.ts';
import { hitAt, permDimViews } from './hits.ts';

const SLOW = { timeout: 60_000 };
const firstDim = (s: Session) => {
  const d = permDimViews(s)[0];
  if (!d) throw new Error('Ukázkový dům nemá v přízemí kótu');
  return d;
};
/** Kolikrát se při vykreslení nakreslil zámek (oblouk třmenu = jediný `arc` v klidu nástroje Výběr). */
const arcs = (plan: ReturnType<typeof attachPlan>) => plan.ctx.calls['arc'] ?? 0;

describe('revize 54-2: trvalé kóty a zámky na obrazovce', SLOW, () => {
  it('revize 54-2 / a: po příkazu, Zpět a Znovu ukazují kóty stav aktuálního modelu', () => {
    const s = houseSession();
    attachPlan(s);
    const dim = firstDim(s);
    expect(dim.locked).toBe(false);
    s.run('dimension.setLocked', { dimensionId: dim.id, locked: true });
    expect(permDimViews(s).find((d) => d.id === dim.id)?.locked).toBe(true);
    s.editor.undo();
    expect(permDimViews(s).find((d) => d.id === dim.id)?.locked).toBe(false);
    s.editor.redo();
    expect(permDimViews(s).find((d) => d.id === dim.id)?.locked).toBe(true);
    s.run('selection.delete', { dimensionIds: [dim.id] });
    expect(permDimViews(s).some((d) => d.id === dim.id)).toBe(false);
    expect(hitAt(s, dim.lock)).toBeNull();
  });

  it('revize 54-2 / b: výběr kóty ukáže zámek hned, zrušení výběru ho skryje', () => {
    const s = houseSession();
    const plan = attachPlan(s);
    const dim = firstDim(s);
    let before = arcs(plan);
    plan.paint();
    expect(arcs(plan)).toBe(before);
    s.selection.only('dimensionIds', [dim.id]);
    s.changed();
    expect(arcs(plan)).toBeGreaterThan(before);
    expect(hitAt(s, dim.lock)).toMatchObject({ kind: 'lock', dim: { id: dim.id } });
    s.selection.clear();
    s.changed();
    before = arcs(plan);
    plan.paint();
    expect(arcs(plan)).toBe(before);
    // Kóta, která brání změně, má zámek i bez výběru.
    s.flashDims = [dim.id];
    s.changed();
    expect(arcs(plan)).toBeGreaterThan(before);
  });

  it('revize 54-2 / c: posun a zoom zámek posunou na obrazovce bez nového výpočtu rozložení', () => {
    const s = houseSession();
    const plan = attachPlan(s);
    const dim = firstDim(s);
    const before = workCounts();
    plan.controller.down({ ...at(300, 300), button: 1 });
    plan.controller.move(at(340, 280));
    plan.controller.up({ ...at(340, 280), button: 1 });
    const panned = firstDim(s);
    expect(panned.lock.x - dim.lock.x).toBeCloseTo(40, 6);
    expect(panned.lock.y - dim.lock.y).toBeCloseTo(-20, 6);
    plan.controller.wheel(panned.lock.x, panned.lock.y, { deltaY: -400 });
    const zoomed = firstDim(s);
    expect(zoomed.textRect).not.toEqual(panned.textRect);
    expect(hitAt(s, { x: zoomed.textRect.x + 1, y: zoomed.textRect.y + 1 })).not.toBeNull();
    expect(workSince(before).dimensionLayout).toBe(0);
  });

  it('revize 54-2 / d: dvě okna s různými pohledy mají každé své kóty', () => {
    const s = houseSession();
    const first = s.viewId;
    const other = Object.values(s.model.views).find((v) => v.storeyId !== s.storeyId)!.id;
    setLayout(s, 2);
    setWindowView(s, 1, other);
    const here = permDimViews(s).map((d) => d.id);
    activate(s, 1);
    expect(s.viewId).toBe(other);
    const there = permDimViews(s).map((d) => d.id);
    expect(there.some((id) => here.includes(id))).toBe(false);
    activate(s, 0);
    expect(s.viewId).toBe(first);
    expect(permDimViews(s).map((d) => d.id)).toEqual(here);
  });
});
