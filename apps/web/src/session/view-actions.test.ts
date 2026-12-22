// Akce uloženého pohledu (návrh ovládání pohledů, body 1–3) a nálezy kontroly rozdílu: přepis názvu jen u právě
// založeného otevřeného pohledu, smazání vrátí okna do pracovního okna, ptá se jen u pohledu na výkresu.
import { describe, expect, it } from 'vitest';
import { Session } from './session.ts';
import { deleteView, duplicateView, newViewFromWindow, openSavedView, takeRename } from './view-actions.ts';
import { setLayout } from './windows.ts';
import { showPlanTab, windowTabs } from './tabs.ts';
import { openSection } from './section-windows.ts';
import { active3d, open3DView, view3d } from '../view3d/state.ts';

describe('navrh-pohledy-ovladani: akce uloženého pohledu', () => {
  it('navrh-pohledy-ovladani / 1: nový pohled z okna se otevře a jen on začne přepisem názvu', () => {
    const s = new Session();
    const work = s.viewId;
    const id = newViewFromWindow(s) as string;
    expect(s.viewId).toBe(id);
    expect(takeRename(s, work)).toBe(false);
    expect(takeRename(s, id)).toBe(true);
    expect(takeRename(s, id)).toBe(false);
  });

  it('připomínka uživatele 2026-12-13: nový pohled z okna řezu je kopie řezu „Řez A (2)“, ne půdorys', () => {
    const s = new Session();
    const r = s.run('section.create', { start: { x: 0, y: 0 }, end: { x: 5000, y: 0 } });
    const sec = (r.ok ? r.created[0] : '') as string;
    openSection(s, sec);
    const views = Object.keys(s.model.views).length;
    const id = newViewFromWindow(s) as string;
    expect(s.model.sections[id]?.name).toBe('Řez A (2)');
    expect(Object.keys(s.model.views)).toHaveLength(views);
    expect(windowTabs(s, s.active)).toContainEqual({ kind: 'section', id });
  });

  it('připomínka uživatele 2026-12-13 / Projekt → Pohledy: pohled z okna řezu nad uloženým půdorysem je řez v Pohledech, půdorys není „otevřený“', () => {
    const s = new Session();
    const saved = duplicateView(s, s.viewId) as string;
    expect(openSavedView(s)).toBe(saved);
    const r = s.run('section.create', { start: { x: 0, y: 0 }, end: { x: 5000, y: 0 } });
    openSection(s, (r.ok ? r.created[0] : '') as string);
    expect(openSavedView(s)).toBeNull();
    const views = Object.keys(s.model.views).length;
    const id = newViewFromWindow(s) as string;
    expect(s.model.sections[id]?.inViews).toBe(true);
    expect(Object.keys(s.model.views)).toHaveLength(views);
    expect(openSavedView(s)).toBeNull();
  });

  it('připomínka uživatele 2026-12-13: nový pohled ze 3D okna je 3D pohled s kamerou okna, ne půdorys, a jde na výkres', () => {
    const s = new Session();
    const from = active3d(s);
    open3DView(s, from.id);
    const camera = {
      position: { x: 9000, y: -7000, z: 6000 },
      target: { x: 1000, y: 2000, z: 1500 },
      focalLength: 33,
      height: 8000,
      aspect: 1.5,
    };
    view3d(s).camera = () => ({ ...camera, projection: 'axonometric' });
    const plans = Object.keys(s.model.views).length;
    const id = newViewFromWindow(s) as string;
    expect(s.model.views3d[id]).toMatchObject({ camera, projection: 'axonometric', inViews: true });
    expect(s.model.views3d[from.id]).toEqual(from);
    expect(Object.keys(s.model.views)).toHaveLength(plans);
    expect(active3d(s).id).toBe(id);
    expect(s.run('sheet.place', { source: { kind: 'view3d', id } }).ok).toBe(true);
  });

  it('kontrola rozdílu 1: přepis názvu se zapomene, když se otevře jiný pohled (řádek nebyl vidět)', () => {
    const s = new Session();
    const work = s.viewId;
    const id = duplicateView(s, work) as string;
    showPlanTab(s, s.active, { kind: 'plan', id: work });
    expect(takeRename(s, work)).toBe(false);
    showPlanTab(s, s.active, { kind: 'plan', id });
    expect(takeRename(s, id)).toBe(false);
  });

  it('navrh-pohledy-ovladani / 3: smazání vrátí okna do pracovního okna; záložka ve druhém okně zmizí', () => {
    const s = new Session();
    const work = s.viewId;
    const id = duplicateView(s, work) as string;
    setLayout(s, 2);
    showPlanTab(s, 1, { kind: 'plan', id: work });
    const ask = () => {
      throw new Error('bez výkresu se neptá');
    };
    expect(deleteView(s, id, ask)).toBe(true);
    expect(s.model.views[id]).toBeUndefined();
    expect(s.windows.map((w) => w.viewId)).toEqual([work, work]);
    expect(windowTabs(s, 1).map((t) => t.id)).toEqual([work]);
  });

  it('navrh-pohledy-ovladani / 3: pohled na výkresu se ptá; Zrušit ho nechá', () => {
    const s = new Session();
    const r = s.run('sheet.place', { source: { kind: 'storey', id: s.storeyId } });
    const id = (r.ok ? r.created[1] : '') as string;
    expect(deleteView(s, id, () => false)).toBe(false);
    expect(s.model.views[id]).toBeDefined();
    expect(deleteView(s, id, () => true)).toBe(true);
    expect(deleteView(s, s.viewId, () => true)).toBe(false);
  });
});
