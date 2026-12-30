// Správnost mezipaměti kresby na úrovni oken (revize 54-1, 61-2): zastaralá kresba po změně modelu je horší
// chyba než pomalá kresba. Plátna jsou bez prohlížeče (testing/), překreslují se jako v aplikaci.
import {
  allWalls,
  drawSection,
  drawView,
  layerScopeItems,
  mergeMaterialItems,
  PREVIEW_CACHE_LIMIT,
  type Model,
} from '@bim-light/core';
import { describe, expect, it } from 'vitest';
import { setLocalItems } from '../session/local-items.ts';
import type { Session } from '../session/session.ts';
import { activate, setLayout, setWindowView } from '../session/windows.ts';
import { at, attachPlan, attachSection, houseSection, houseSession } from '../testing/house-session.ts';
import { drawings, drawStats, sectionDrawing, viewDrawing } from './drawings.ts';

const shown = (s: Session, viewId = s.viewId) => viewDrawing(s, s.model, viewId);
const fresh = (s: Session, viewId = s.viewId) => drawView(s.model, viewId);
const wallOf = (s: Session) => allWalls(s.model).find((w) => w.storeyId === s.storeyId)!.id;
const has = (d: { primitives: readonly { source: { elementId?: string } }[] }, id: string) =>
  d.primitives.some((p) => p.source.elementId === id);
const SLOW = { timeout: 60_000 };
const moves = (plan: ReturnType<typeof attachPlan>, n = 10) => {
  for (let i = 0; i < n; i++) plan.controller.move(at(100 + i * 7, 150 + i * 5));
};

describe('revize 54-1, 61-2: okna po změně dostanou kresbu aktuálního modelu', SLOW, () => {
  it('revize 54-1 / a, b: po příkazu, Zpět a Znovu je v okně půdorysu i řezu kresba aktuálního modelu', () => {
    const s = houseSession();
    const sectionId = houseSection(s.model);
    attachPlan(s);
    attachSection(s, sectionId);
    const wall = wallOf(s);
    const check = (drawn: boolean) => {
      expect(has(shown(s), wall)).toBe(drawn);
      expect(shown(s)).toEqual(fresh(s));
      expect(sectionDrawing(s, s.model, sectionId)).toEqual(drawSection(s.model, sectionId));
    };
    check(true);
    const before = { ...drawStats(s) };
    expect(s.run('selection.delete', { wallIds: [wall] }).ok).toBe(true);
    check(false);
    // Jedno sestavení na okno a změnu modelu, ne víc.
    expect(drawStats(s)).toMatchObject({ view: before.view + 1, section: before.section + 1 });
    s.editor.undo();
    check(true);
    s.editor.redo();
    check(false);
    // Zpět a Znovu se vrací k modelům, jejichž kresba už je hotová.
    expect(drawStats(s)).toMatchObject({ view: before.view + 1, section: before.section + 1 });
  });

  it('revize 54-1 / c: konstrukční zobrazení, průchozí materiál, trasování a přepnutí pohledu dají správnou kresbu', () => {
    const s = houseSession();
    const plan = attachPlan(s);
    const all = shown(s);
    setLocalItems(s, layerScopeItems(s.model.display, s.view, 'core'));
    expect(shown(s)).toEqual(fresh(s));
    expect(shown(s)).not.toEqual(all);
    s.editor.undo();
    expect(shown(s)).toBe(all);
    setLocalItems(s, mergeMaterialItems(s.model.display, s.view, false));
    expect(shown(s)).toEqual(fresh(s));
    expect(drawStats(s).view).toBe(3);
    // Trasování = kresba pohledu jiného podlaží navíc: jedno sestavení, další pohyby žádné.
    s.screen = { ...s.screen, trace: { ...s.screen.trace, on: true } };
    s.changed();
    expect(drawStats(s).view).toBe(4);
    moves(plan);
    expect(drawStats(s).view).toBe(4);
    const other = Object.values(s.model.views).find((v) => v.storeyId !== s.storeyId)!;
    s.setView(other.id);
    expect(s.viewId).toBe(other.id);
    expect(shown(s)).toEqual(fresh(s));
  });

  it('revize 54-1 / d, e: dvě okna s různými pohledy se neovlivní a pohyb myši je nepřepočítá', () => {
    const s = houseSession();
    const first = s.viewId;
    const other = Object.values(s.model.views).find((v) => v.storeyId !== s.storeyId)!.id;
    setLayout(s, 2);
    setWindowView(s, 1, other);
    const a = attachPlan(s, 0);
    const b = attachPlan(s, 1);
    const before = drawStats(s).view;
    moves(a);
    activate(s, 1);
    moves(b);
    b.controller.wheel(300, 300, { deltaY: -240 });
    activate(s, 0);
    expect(drawStats(s).view).toBe(before);
    expect(shown(s, first)).toEqual(fresh(s, first));
    expect(shown(s, other)).toEqual(fresh(s, other));
    expect(shown(s, first)).not.toEqual(shown(s, other));
    // Změna modelu: každé okno sestaví svou kresbu právě jednou.
    const wall = wallOf(s);
    s.run('selection.delete', { wallIds: [wall] });
    moves(a);
    expect(drawStats(s).view).toBe(before + 2);
    expect(has(shown(s, first), wall)).toBe(false);
    expect(shown(s, other)).toEqual(fresh(s, other));
  });
});

describe('revize 54-1, 51-1 / náhled rozdělaného nástroje', SLOW, () => {
  it('revize 54-1: náhledy mezipaměť nezaplní a po ukončení nástroje je zpět kresba skutečného modelu', () => {
    const s = houseSession();
    const plan = attachPlan(s);
    const real = shown(s);
    const wall = wallOf(s);
    const size = drawings(s).size;
    // Každý pohyb myši = jiné parametry = nový zkušební model (jako tažení úchopu).
    let y = 0;
    const drag = () =>
      s.editor.preview('selection.move', { wallIds: [wall], vector: { x: 0, y: ++y, z: 0 } });
    s.tool.overlay = () => ({ previewModel: drag() as Model });
    const before = drawStats(s).view;
    moves(plan);
    expect(drawStats(s).view).toBe(before + 10);
    expect(drawings(s).size).toBe(size + PREVIEW_CACHE_LIMIT);
    // Stejné parametry při dalším překreslení (myš stojí) = tentýž zkušební model, kresba se nepočítá znovu
    // (revize 51-1: náhled se pamatuje v editoru podle modelu a parametrů).
    s.tool.overlay = () => ({
      previewModel: s.editor.preview('selection.delete', { wallIds: [wall] }) as Model,
    });
    const preview = s.editor.preview('selection.delete', { wallIds: [wall] }) as Model;
    moves(plan, 5);
    expect(drawStats(s).view).toBe(before + 11);
    expect(has(viewDrawing(s, preview, s.viewId), wall)).toBe(false);
    s.setTool('select');
    moves(plan, 5);
    expect(drawStats(s).view).toBe(before + 11);
    expect(shown(s)).toBe(real);
    expect(has(shown(s), wall)).toBe(true);
  });

  it('revize 61-2: náhled přesunu v okně řezu kresbu skutečného modelu nevytlačí', () => {
    const s = houseSession();
    const sectionId = houseSection(s.model);
    const sec = attachSection(s, sectionId);
    const real = sectionDrawing(s, s.model, sectionId);
    const wall = wallOf(s);
    const before = drawStats(s).section;
    // Každé vykreslení jiný posun (tažení) = nová kresba; stejný posun znovu = hotová kresba (revize 51-1).
    let y = 0;
    const preview = (get: () => Model | null) => {
      sec.surface.tool.overlay = () => ({ previewModel: get() });
    };
    preview(() => s.editor.preview('selection.move', { wallIds: [wall], vector: { x: 0, y: ++y, z: 0 } }));
    for (let i = 0; i < 6; i++) sec.paint();
    expect(drawStats(s).section).toBe(before + 6);
    preview(() => s.editor.preview('selection.delete', { wallIds: [wall] }));
    for (let i = 0; i < 6; i++) sec.paint();
    expect(drawStats(s).section).toBe(before + 7);
    preview(() => null);
    for (let i = 0; i < 6; i++) sec.paint();
    expect(drawStats(s).section).toBe(before + 7);
    expect(sectionDrawing(s, s.model, sectionId)).toBe(real);
  });
});
