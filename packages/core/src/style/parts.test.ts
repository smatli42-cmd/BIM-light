import { describe, expect, it } from 'vitest';
import { vec } from '../geometry/index.ts';
import { drawSection } from '../section/draw.ts';
import { fixture } from '../testing/fixture.ts';
import { drawView } from '../view/draw-view.ts';
import { isViewModified } from '../view/effective.ts';
import { DRAWING_PARTS, partVisible } from './parts.ts';
import { parseDisplayPackage, exportDisplayPackage } from './package.ts';

/** Místnost s oknem a dveřmi a pohledy kolem budovy. */
function house() {
  const f = fixture();
  const [l, t, r, b] = f.run('wall.rectangle', {
    storeyId: f.storeyId,
    typeId: f.type('Zdivo 300'),
    a: vec(0, 0),
    b: vec(6000, 4000),
  }) as string[];
  f.run('window.place', { wallId: b, template: 'okno-1k', offset: 2000 });
  f.run('window.place', { wallId: t, template: 'dvere-1k', offset: 2000 });
  void l;
  void r;
  return f;
}

const roles = (prims: readonly { source?: { role: string } }[]) => prims.map((p) => p.source?.role ?? '');
const sectionRoles = (f: ReturnType<typeof fixture>) =>
  Object.keys(f.model.sections).flatMap((id) => roles(drawSection(f.model, id).primitives));

describe('pokyn uživatele 2026-11-30: co je ve stylu vidět (podprvky kresby, základy 26, 27, 30, 31)', () => {
  it('výchozí stav podle podrobnosti: Studie bez kování a popisu, Projekt vše', () => {
    const f = house();
    const view = f.model.views[f.viewId]!;
    for (const [style, coarse] of [
      ['Studie', true],
      ['Projekt', false],
    ] as const) {
      f.run('view.setStyle', { viewId: f.viewId, styleId: f.style(style) });
      const v = f.model.views[f.viewId]!;
      for (const p of DRAWING_PARTS)
        expect(partVisible(f.model.display, v, p.key)).toBe(coarse ? p.study : p.project);
    }
    expect(view).toBeDefined();
  });

  it('priorita: místní úprava pohledu > styl > výchozí; úprava = „upraveno“, Uložit jako styl ji převezme', () => {
    const f = house();
    f.run('view.setStyle', { viewId: f.viewId, styleId: f.style('Projekt') });
    f.run('style.setParts', { styleId: f.style('Projekt'), parts: { 'window.planHardware': false } });
    const v = () => f.model.views[f.viewId]!;
    expect(partVisible(f.model.display, v(), 'window.planHardware')).toBe(false);
    f.run('view.setParts', { viewId: f.viewId, parts: { 'window.planHardware': true } });
    expect(partVisible(f.model.display, v(), 'window.planHardware')).toBe(true);
    expect(isViewModified(v())).toBe(true);
    const [styleId] = f.run('style.saveFromView', { viewId: f.viewId, name: 'Projekt s kováním' });
    expect(f.model.display.styles[styleId as string]!.items?.['window.planHardware']).toEqual({
      visible: true,
    });
    expect(isViewModified(v())).toBe(false);
    f.run('view.setParts', { viewId: f.viewId, parts: { 'window.planHardware': null } });
    expect(isViewModified(v())).toBe(false);
  });

  it('style.create: kopie předvolby s vlastní kombinací vrstev a položkami; neznámá položka = chyba', () => {
    const f = house();
    const [id, combo] = f.run('style.create', {
      name: 'Stavební povolení',
      fromStyleId: f.style('Projekt'),
      parts: { 'window.viewHardware': false },
    }) as string[];
    const s = f.model.display.styles[id!]!;
    expect(s.name).toBe('Stavební povolení');
    expect(s.layerCombinationId).toBe(combo);
    expect(s.items).toEqual({ 'window.viewHardware': { visible: false } });
    expect(() => f.run('style.setParts', { styleId: id, parts: { 'okno.nesmysl': true } })).toThrow(
      /Neznámé/,
    );
  });

  it('základ 31: položky se přenáší v balíčku zobrazení (export → import)', () => {
    const f = house();
    f.run('style.setParts', { styleId: f.style('Studie'), parts: { 'window.viewHardware': true } });
    const parsed = parseDisplayPackage(exportDisplayPackage(f.model.display));
    expect(parsed.ok).toBe(true);
    if (parsed.ok) {
      const s = Object.values(parsed.settings.styles).find((x) => x.name === 'Studie')!;
      expect(s.items).toEqual({ 'window.viewHardware': { visible: true } });
    }
  });

  it('kresba: půdorys – kování a oblouk dveří, pohledy – otevírání a kování podle položek', () => {
    const f = house();
    f.run('view.setStyle', { viewId: f.viewId, styleId: f.style('Projekt') });
    const plan = () => roles(drawView(f.model, f.viewId).primitives);
    expect(plan()).toContain('kování');
    expect(plan()).toContain('oblouk otvírání');
    for (const id of Object.keys(f.model.sections))
      f.run('section.update', { sectionId: id, styleId: f.style('Projekt') });
    expect(sectionRoles(f)).toContain('otvírání');
    expect(sectionRoles(f)).toContain('kování');
    f.run('view.setParts', {
      viewId: f.viewId,
      parts: { 'window.planHardware': false, 'door.planHardware': false, 'door.planSwing': false },
    });
    expect(plan()).not.toContain('kování');
    expect(plan()).not.toContain('oblouk otvírání');
    for (const id of Object.keys(f.model.sections))
      f.run('section.update', { sectionId: id, styleId: f.style('Studie') });
    expect(sectionRoles(f)).toContain('otvírání');
    expect(sectionRoles(f)).not.toContain('kování');
  });
});
